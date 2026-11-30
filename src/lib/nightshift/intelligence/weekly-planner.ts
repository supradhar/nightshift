import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";
import { classifyCompanyVertical } from "@/lib/nightshift/playbooks/verticals";

/**
 * Generates a concrete Monday–Friday founder & agent execution calendar
 * tailored to the company's vertical, pending leads, inbox queue, and build backlog.
 */

export interface DayPlanItem {
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday";
  theme: string;
  owner: "Founder" | "Agents" | "Both";
  tasks: string[];
}

export function buildWeeklyExecutionPlan(company: Company, product: CompanyProduct): DayPlanItem[] {
  const { blueprint } = classifyCompanyVertical(company);
  const uncontacted = (company.leads ?? []).filter((l) => !l.contactedAt).length;
  const openTasks = (product.buildTasks ?? []).filter((t) => t.status === "open").slice(0, 3);
  const pendingReplies = (company.inbox ?? []).filter((m) => !m.sentAt).length;

  return [
    {
      day: "Monday",
      theme: "Pipeline & Positioning Alignment",
      owner: "Both",
      tasks: [
        `Review CEO mission & ${blueprint.name} KPI targets.`,
        uncontacted > 0
          ? `Approve and launch outreach to ${uncontacted} queued lead(s).`
          : `Import 15–25 new prospects matching: ${blueprint.idealCustomerProfile}`,
        `Verify landing conversion hook on /c/${company.slug}.`,
      ],
    },
    {
      day: "Tuesday",
      theme: "Product Shipping & Activation",
      owner: "Agents",
      tasks: [
        openTasks[0] ? `Ship backlog item: ${openTasks[0].title}` : "Review custom screens in /c/" + company.slug + "/app",
        `Verify onboarding milestone: ${blueprint.onboardingMilestones[0] ?? "Import starter data"}`,
        "Confirm /api/c/" + company.slug + "/health returns 200 OK.",
      ],
    },
    {
      day: "Wednesday",
      theme: "Distribution & Content Push",
      owner: "Both",
      tasks: [
        `Publish X thread and LinkedIn post via ${blueprint.topChannels[0] ?? "organic social"}.`,
        pendingReplies > 0
          ? `Clear ${pendingReplies} pending support reply draft(s) in Workspace.`
          : "Follow up on 3-day-old outbound sequence step 1 contacts.",
      ],
    },
    {
      day: "Thursday",
      theme: "Conversion & Experimentation",
      owner: "Founder",
      tasks: [
        "Run landing SEO & persona simulation check.",
        "Review waitlist-to-checkout funnel and test a promo code campaign.",
        openTasks[1] ? `Prioritize next engineering task: ${openTasks[1].title}` : "Audit CRM deal stage progression.",
      ],
    },
    {
      day: "Friday",
      theme: "Financial Close & Weekly Retro",
      owner: "Both",
      tasks: [
        "Reconcile revenue and cloud/AI expenses in Finance ledger.",
        "Export weekly investor & progress update.",
        "Confirm weekend 24/7 or nightly agent cadence.",
      ],
    },
  ];
}
