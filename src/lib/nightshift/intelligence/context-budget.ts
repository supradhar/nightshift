import { DOCUMENT_LABELS, type Company, type CompanyDocument } from "@/lib/nightshift/types";

/**
 * Token budget planner and resilient structured-JSON extractor for AI model calls,
 * tuned so smaller/free models stay within context limits without dropping critical facts.
 */

export interface ContextSection {
  id: string;
  label: string;
  priority: number;
  content: string;
  required?: boolean;
}

export interface BudgetedPrompt {
  prompt: string;
  estimatedTokens: number;
  includedIds: string[];
  truncatedIds: string[];
  droppedIds: string[];
}

/** Fast deterministic token approximation (~4 characters per token for English/Markdown). */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.8);
}

/** Trim text on a clean line or sentence boundary to fit within a token ceiling. */
export function truncateToTokenBudget(text: string, maxTokens: number): { text: string; truncated: boolean } {
  if (maxTokens <= 0) return { text: "", truncated: text.length > 0 };
  const maxChars = Math.floor(maxTokens * 3.8);
  if (text.length <= maxChars) return { text, truncated: false };
  const slice = text.slice(0, Math.max(0, maxChars - 16));
  const lastNewline = slice.lastIndexOf("\n");
  const cut = lastNewline > maxChars * 0.6 ? slice.slice(0, lastNewline) : slice;
  return { text: `${cut.trimEnd()}\n…[truncated]`, truncated: true };
}

/** Assemble a prompt from prioritized sections within `maxTokens`. */
export function composeBudgetedPrompt(
  sections: ContextSection[],
  maxTokens = 6000,
): BudgetedPrompt {
  const ordered = [...sections].sort((a, b) => {
    if (Boolean(a.required) !== Boolean(b.required)) return a.required ? -1 : 1;
    return b.priority - a.priority;
  });

  let remaining = maxTokens;
  const parts: string[] = [];
  const includedIds: string[] = [];
  const truncatedIds: string[] = [];
  const droppedIds: string[] = [];

  for (const sec of ordered) {
    const body = sec.content.trim();
    if (!body) continue;
    const header = sec.label ? `## ${sec.label}\n` : "";
    const fullBlock = `${header}${body}`;
    const needed = estimateTokens(fullBlock) + 4;

    if (needed <= remaining) {
      parts.push(fullBlock);
      remaining -= needed;
      includedIds.push(sec.id);
    } else if (sec.required || remaining >= 120) {
      const headerTokens = estimateTokens(header) + 4;
      const { text, truncated } = truncateToTokenBudget(body, Math.max(40, remaining - headerTokens));
      if (text) {
        parts.push(`${header}${text}`);
        remaining = Math.max(0, remaining - estimateTokens(`${header}${text}`) - 4);
        includedIds.push(sec.id);
        if (truncated) truncatedIds.push(sec.id);
      } else {
        droppedIds.push(sec.id);
      }
    } else {
      droppedIds.push(sec.id);
    }
  }

  const prompt = parts.join("\n\n");
  return {
    prompt,
    estimatedTokens: estimateTokens(prompt),
    includedIds,
    truncatedIds,
    droppedIds,
  };
}

/** Build a prioritized context bundle for a Nightshift agent run. */
export function buildAgentContextSections(
  company: Company,
  docs: CompanyDocument[],
  recent: string[],
  taskInstruction: string,
): ContextSection[] {
  const sections: ContextSection[] = [
    {
      id: "instruction",
      label: "Task",
      priority: 100,
      required: true,
      content: taskInstruction,
    },
    {
      id: "company_brief",
      label: "Company Brief",
      priority: 95,
      required: true,
      content: [
        `Name: ${company.name} (/c/${company.slug})`,
        `Idea: ${company.idea}`,
        company.description ? `Description: ${company.description}` : "",
        company.targetCustomer ? `Target customer: ${company.targetCustomer}` : "",
        `Stage: ${company.status} | Website: ${company.websiteStatus}`,
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];

  if (company.briefFiles?.length) {
    const fileText = company.briefFiles
      .slice(0, 5)
      .map((f) => `### ${f.name}\n${f.text}`)
      .join("\n\n");
    sections.push({
      id: "uploaded_files",
      label: "Founder Brief Files",
      priority: 85,
      content: fileText,
    });
  }

  if (recent.length) {
    sections.push({
      id: "recent_activity",
      label: "Recent Activity",
      priority: 75,
      content: recent.slice(0, 8).map((r) => `- ${r}`).join("\n"),
    });
  }

  docs
    .filter((d) => d.kind !== "website_spec")
    .slice(0, 6)
    .forEach((doc, idx) => {
      sections.push({
        id: `doc_${doc.kind}`,
        label: `Existing ${DOCUMENT_LABELS[doc.kind]}`,
        priority: Math.max(20, 70 - idx * 8),
        content: doc.content,
      });
    });

  return sections;
}

/**
 * Extract and repair JSON from messy LLM completions (markdown code fences,
 * preamble/postamble prose, trailing commas). Returns null if unparseable.
 */
export function extractStructuredJson<T = unknown>(rawCompletion: string): T | null {
  const trimmed = rawCompletion.trim();
  if (!trimmed) return null;

  const candidates: string[] = [];

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) candidates.push(fenceMatch[1].trim());
  candidates.push(trimmed);

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  const firstBracket = trimmed.indexOf("[");
  const lastBracket = trimmed.lastIndexOf("]");
  if (firstBracket >= 0 && lastBracket > firstBracket) {
    candidates.push(trimmed.slice(firstBracket, lastBracket + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      // Try light syntax repair (trailing commas before } or ]).
      const repaired = candidate.replace(/,\s*([}\]])/g, "$1");
      try {
        return JSON.parse(repaired) as T;
      } catch {
        continue;
      }
    }
  }

  return null;
}
