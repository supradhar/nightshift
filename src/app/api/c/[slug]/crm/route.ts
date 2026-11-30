import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { resolveRuntimeAccess } from "@/lib/nightshift/runtime/access";
import { companyCrm, DEAL_STAGES, summarizePipeline } from "@/lib/nightshift/runtime/crm";
import { companyWebhooks } from "@/lib/nightshift/runtime/webhooks";

export const dynamic = "force-dynamic";

const CreateDealSchema = v.object({
  title: v.string().trim().min(2).max(120),
  contactName: v.string().trim().min(1).max(80),
  contactEmail: v.string().trim().email(),
  companyName: v.string().trim().max(100).optional(),
  valueUsd: v.number().coerce().nonNegative().max(10_000_000),
  stage: v.enumOf(DEAL_STAGES).optional(),
  owner: v.string().trim().max(60).optional(),
  nextFollowUpDate: v.string().trim().max(20).optional(),
});

const PatchDealSchema = v.object({
  dealId: v.string().trim().min(1),
  stage: v.enumOf(DEAL_STAGES).optional(),
  note: v.string().trim().min(1).max(1000).optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "read");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const deals = await companyCrm.listDeals(slug);
  return json({
    deals,
    summary: summarizePipeline(deals),
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "write");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  try {
    const body = CreateDealSchema.parse(await request.json());
    const deal = await companyCrm.createDeal(slug, body);
    await auditTrail.append(slug, {
      actor: access.actor,
      action: "crm.deal_create",
      target: deal.id,
      meta: { title: deal.title, valueUsd: deal.valueUsd, stage: deal.stage },
    });
    return json({ ok: true, deal }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "write");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  try {
    const body = PatchDealSchema.parse(await request.json());
    let updated = null;
    if (body.stage) {
      updated = await companyCrm.updateStage(slug, body.dealId, body.stage);
      if (updated) {
        await auditTrail.append(slug, {
          actor: access.actor,
          action: "crm.stage_change",
          target: updated.id,
          meta: { stage: body.stage },
        });
        await companyWebhooks.dispatch(slug, "deal.stage_changed", {
          dealId: updated.id,
          title: updated.title,
          stage: updated.stage,
          valueUsd: updated.valueUsd,
        });
      }
    }
    if (body.note) {
      updated = await companyCrm.addNote(slug, body.dealId, access.actor, body.note);
    }
    if (!updated) return error("Deal not found", 404);
    return json({ ok: true, deal: updated });
  } catch (err) {
    return handleError(err);
  }
}
