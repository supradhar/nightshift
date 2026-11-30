import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { computeOutreachFunnel } from "@/lib/nightshift/comms/campaign-analytics";
import { buildDnsChecklist, buildWarmupSchedule, scoreEmailSubject } from "@/lib/nightshift/comms/deliverability";
import { summarizeInboxQueue } from "@/lib/nightshift/comms/inbound-router";
import { planOutreachBatch } from "@/lib/nightshift/comms/sequences";
import { formatForPlatform, scheduleSocialQueue } from "@/lib/nightshift/comms/social-scheduler";

export const dynamic = "force-dynamic";

const CheckSubjectSchema = v.object({
  subject: v.string().trim().min(1).max(200),
  domainEmail: v.string().trim().optional(),
  provider: v.enumOf(["resend", "smtp"]).optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  const funnel = computeOutreachFunnel(company);
  const inbox = summarizeInboxQueue(company.inbox ?? []);
  const nextBatch = planOutreachBatch({ company });
  const socialSchedule = scheduleSocialQueue(company.posts ?? []);
  const formattedPosts = (company.posts ?? []).slice(0, 10).map((p) => ({
    id: p.id,
    ...formatForPlatform(p.platform, p.body),
  }));

  return json({
    funnel,
    inbox,
    nextBatchCount: nextBatch.length,
    socialSchedule,
    formattedPosts,
    warmup: buildWarmupSchedule(100),
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  try {
    const body = CheckSubjectSchema.parse(await request.json());
    const subjectScore = scoreEmailSubject(body.subject);
    const dns = buildDnsChecklist(body.domainEmail || `hello@${company.slug}.com`, body.provider ?? "resend");
    return json({ subjectScore, dns });
  } catch (err) {
    return handleError(err);
  }
}
