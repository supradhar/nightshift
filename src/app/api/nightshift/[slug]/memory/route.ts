import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { memoryGraph } from "@/lib/nightshift/orchestration/memory-graph";
import { AGENT_KEYS } from "@/lib/nightshift/types";

export const dynamic = "force-dynamic";

const RememberSchema = v.object({
  kind: v.enumOf(["fact", "decision", "objection", "citation", "metric"]),
  agent: v.enumOf(AGENT_KEYS),
  statement: v.string().trim().min(5).max(800),
  confidence: v.number().coerce().min(0.1).max(1).optional(),
  tags: v.array(v.string().trim().max(40)).optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query) {
    const recalled = await memoryGraph.recall(slug, query, 12);
    return json({ nodes: recalled });
  }

  const nodes = await memoryGraph.listActive(slug);
  return json({ nodes });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  try {
    const body = RememberSchema.parse(await request.json());
    const node = await memoryGraph.remember(slug, body);
    return json({ ok: true, node }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
