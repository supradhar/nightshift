/**
 * Thin LLM client. Works with any OpenAI-compatible endpoint (OpenAI, Groq, OpenRouter,
 * Together, Gemini's OpenAI endpoint, Ollama) or Anthropic directly. With no key configured
 * the agents fall back to "draft mode": structured, editable drafts built from the company brief.
 */

export type AiMode = "anthropic" | "openai" | "draft";

export interface AiRequest {
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  model?: string;
}

export function aiMode(): AiMode {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.AI_BASE_URL) {
    return "openai";
  }
  return "draft";
}

function aiBase(): string {
  if (process.env.AI_BASE_URL) return process.env.AI_BASE_URL.replace(/\/$/, "");
  if (process.env.OPENROUTER_API_KEY && !process.env.AI_API_KEY) return "https://openrouter.ai/api/v1";
  return "https://api.openai.com/v1";
}

const OPENROUTER_FREE = [
  "poolside/laguna-s-2.1:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "openrouter/free",
];

export function aiModel(): string {
  if (process.env.AI_MODEL) return process.env.AI_MODEL;
  if (aiBase().includes("openrouter.ai")) return OPENROUTER_FREE[0];
  return aiMode() === "anthropic" ? "claude-3-5-haiku-latest" : "gpt-4o-mini";
}

function modelsToTry(explicit?: string): string[] {
  const extra = (process.env.AI_FALLBACK_MODELS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const builtin = aiBase().includes("openrouter.ai") ? OPENROUTER_FREE : [];
  return [...new Set([explicit, aiModel(), ...extra, ...builtin].filter(Boolean) as string[])];
}

export function aiLabel(): string {
  const mode = aiMode();
  if (mode === "draft") return "Draft mode (no AI key)";
  const host = (() => {
    try {
      const url = mode === "anthropic" ? (process.env.AI_BASE_URL ?? "https://api.anthropic.com") : aiBase();
      return new URL(url).hostname;
    } catch {
      return mode;
    }
  })();
  const extras = modelsToTry().filter((m) => m !== aiModel()).slice(0, 2);
  return extras.length ? `${aiModel()} via ${host} (free fallbacks ready)` : `${aiModel()} via ${host}`;
}

export class AiError extends Error {}

async function anthropic(req: AiRequest): Promise<string> {
  const res = await fetch(`${(process.env.AI_BASE_URL ?? "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: req.model ?? aiModel(),
      max_tokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
      temperature: req.temperature ?? 0.7,
      system: req.system,
      messages: [{ role: "user", content: req.prompt }],
    }),
    signal: AbortSignal.timeout(req.timeoutMs ?? GENERATE_TIMEOUT_MS),
  });
  if (!res.ok) throw new AiError(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? []).map((c) => c.text ?? "").join("");
  if (!text.trim()) throw new AiError("Anthropic returned an empty response");
  return text;
}

function messageText(msg: { content?: unknown; reasoning?: string; reasoning_content?: string } | undefined): string {
  if (!msg) return "";
  const c = msg.content;
  let text = "";
  if (typeof c === "string") text = c;
  else if (Array.isArray(c)) {
    text = c
      .map((p) => {
        if (typeof p === "string") return p;
        if (p && typeof p === "object" && "text" in p) return String((p as { text?: string }).text ?? "");
        return "";
      })
      .join("");
  }
  if (!text.trim()) text = msg.reasoning_content || msg.reasoning || "";
  return text;
}

async function openai(req: AiRequest): Promise<string> {
  const base = aiBase();
  const key = process.env.AI_API_KEY ?? process.env.OPENROUTER_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
  const openrouter = base.includes("openrouter.ai");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(key ? { authorization: `Bearer ${key}` } : {}),
      ...(openrouter
        ? {
            "HTTP-Referer": process.env.PUBLIC_URL ?? "http://127.0.0.1:4820",
            "X-Title": "Nightshift",
          }
        : {}),
    },
    body: JSON.stringify({
      model: req.model ?? aiModel(),
      max_tokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
      temperature: req.temperature ?? 0.7,
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.prompt },
      ],
    }),
    signal: AbortSignal.timeout(req.timeoutMs ?? GENERATE_TIMEOUT_MS),
  });
  if (!res.ok) throw new AiError(`${base} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as {
    choices?: { message?: { content?: unknown; reasoning?: string; reasoning_content?: string } }[];
  };
  const text = messageText(data.choices?.[0]?.message);
  if (!text.trim()) throw new AiError("Model returned an empty response");
  return text;
}

const GENERATE_TIMEOUT_MS = 110_000;
const DEFAULT_MAX_TOKENS = 1800;
const CREDIT_RETRY_TOKENS = 700;

function shouldTryNext(err: unknown) {
  const m = err instanceof Error ? err.message : String(err);
  return /\b(402|429|403)\b/.test(m) || /empty response|timed out/i.test(m);
}

function creditLimited(err: unknown) {
  const m = err instanceof Error ? err.message : String(err);
  return /\b402\b/.test(m) && /max_tokens|credits/i.test(m);
}

async function callOnce(req: AiRequest): Promise<string> {
  const mode = aiMode();
  const timeoutMs = req.timeoutMs ?? GENERATE_TIMEOUT_MS;
  const pending = mode === "anthropic" ? anthropic(req) : openai(req);
  void pending.catch(() => undefined);
  return Promise.race([
    pending,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new AiError("Model timed out")), timeoutMs);
    }),
  ]);
}

/** Returns model text, or null in draft mode / on timeout so the caller can use its template. */
export async function generate(req: AiRequest): Promise<string | null> {
  const mode = aiMode();
  if (mode === "draft") return null;
  const timeoutMs = req.timeoutMs ?? GENERATE_TIMEOUT_MS;
  let maxTokens = req.maxTokens ?? DEFAULT_MAX_TOKENS;
  const chain = mode === "anthropic" ? [req.model ?? aiModel()] : modelsToTry(req.model);

  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    try {
      return await callOnce({ ...req, timeoutMs, maxTokens, model });
    } catch (err) {
      console.error(`[nightshift] generate failed (${model}):`, err instanceof Error ? err.message : err);
      if (creditLimited(err) && maxTokens > CREDIT_RETRY_TOKENS) {
        maxTokens = CREDIT_RETRY_TOKENS;
        try {
          return await callOnce({ ...req, timeoutMs, maxTokens, model });
        } catch (retryErr) {
          console.error(`[nightshift] generate retry failed (${model}):`, retryErr instanceof Error ? retryErr.message : retryErr);
          if (!shouldTryNext(retryErr) || i === chain.length - 1) return null;
          continue;
        }
      }
      if (!shouldTryNext(err) || i === chain.length - 1) return null;
    }
  }
  return null;
}
