import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { productStore } from "@/lib/nightshift/product/store";
import { generate } from "@/lib/nightshift/ai";
import { newId } from "@/lib/nightshift/ids";
import { redirectTo } from "@/lib/base-url";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return redirectTo("/nightshift");
  await ensureProvisioned(company);
  const fd = await req.formData();
  const action = String(fd.get("action") ?? "chat");
  const now = new Date().toISOString();

  if (action === "chat") {
    const text = String(fd.get("message") ?? "").trim().slice(0, 2000);
    if (!text) return redirectTo(`/c/${slug}/app/chat`);
    const product = (await productStore.get(slug))!;
    const knowledge = (product.knowledge ?? [])
      .slice(0, 8)
      .map((k) => `### ${k.title}\n${k.body}`)
      .join("\n\n");
    await productStore.update(slug, (p) => {
      p.chats.push({ id: newId(), role: "user", text, createdAt: now });
    });
    const reply =
      (await generate({
        system: `You are the in-product assistant for ${company.name}. Idea: ${company.idea.slice(0, 800)}. Be concrete. Do not invent customers or metrics.`,
        prompt: `${knowledge ? `Knowledge base:\n${knowledge}\n\n` : ""}User: ${text}`,
        maxTokens: 500,
        timeoutMs: 45_000,
        temperature: 0.4,
      })) ?? `I could not reach the model just now. ${company.name} still has your question saved. Try again in a moment.`;
    await productStore.update(slug, (p) => {
      p.chats.push({ id: newId(), role: "assistant", text: reply, createdAt: new Date().toISOString() });
    });
    return redirectTo(`/c/${slug}/app/chat`);
  }

  if (action === "run") {
    const id = String(fd.get("id") ?? "");
    const product = (await productStore.get(slug))!;
    const agent = product.assistants.find((a) => a.id === id);
    if (!agent) return redirectTo(`/c/${slug}/app/agents`);
    const knowledge = (product.knowledge ?? []).slice(0, 6).map((k) => `${k.title}: ${k.body}`).join("\n");
    const output =
      (await generate({
        system: agent.instructions,
        prompt: `Company: ${company.name}\nIdea: ${company.idea.slice(0, 800)}\n${knowledge ? `Knowledge:\n${knowledge}\n` : ""}Run now. Produce a useful result under 250 words.`,
        maxTokens: 500,
        timeoutMs: 45_000,
        temperature: 0.4,
      })) ?? "The model did not return a result. The agent is still configured — run it again when the API is healthy.";
    await productStore.update(slug, (p) => {
      const row = p.assistants.find((a) => a.id === id);
      if (row) {
        row.lastOutput = output;
        row.lastRunAt = new Date().toISOString();
      }
      p.events.unshift({ id: newId(), kind: "agent_run", detail: `${agent.name} ran`, createdAt: new Date().toISOString() });
    });
    return redirectTo(`/c/${slug}/app/agents`);
  }

  if (action === "knowledge") {
    const title = String(fd.get("title") ?? "").trim().slice(0, 120);
    const body = String(fd.get("body") ?? "").trim().slice(0, 4000);
    if (!title || !body) return redirectTo(`/c/${slug}/app/knowledge?error=title`);
    await productStore.update(slug, (p) => {
      p.knowledge.unshift({ id: newId(), title, body, createdAt: now });
    });
    return redirectTo(`/c/${slug}/app/knowledge`);
  }

  return redirectTo(`/c/${slug}/app`);
}
