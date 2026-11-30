import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { AGENT_KEYS } from "@/lib/nightshift/types";
import { previewAgentRun } from "@/lib/nightshift/intelligence/sandbox-runner";
import { simulatePersonaReactions } from "@/lib/nightshift/intelligence/persona-simulator";

export const dynamic = "force-dynamic";

const SandboxRequestSchema = v.object({
  agent: v.enumOf(AGENT_KEYS),
  tokenBudget: v.number().coerce().int().min(500).max(32_000).optional(),
  copyText: v.string().trim().max(8000).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  try {
    const body = SandboxRequestSchema.parse(await request.json());
    const [docs, tasks] = await Promise.all([
      nightshift.listDocuments(company.id),
      nightshift.listTasks(company.id, 12),
    ]);
    const recent = tasks.map((t) => `${t.agent} — ${t.summary}`);
    const preview = previewAgentRun(body.agent, company, docs, recent, body.tokenBudget ?? 5500);
    const personas = simulatePersonaReactions(body.copyText || preview.draftPreview);
    return json({ preview, personas });
  } catch (err) {
    return handleError(err);
  }
}
