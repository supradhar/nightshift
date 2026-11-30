import type { Company, CompanyDocument } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";
import { classifyCompanyVertical } from "@/lib/nightshift/playbooks/verticals";
import { inferMonthlyPriceCents } from "@/lib/nightshift/product/pricing";

/**
 * Generates a structured 10-slide pitch deck outline from a Nightshift company,
 * its vertical benchmarks, product traction, and agent research.
 */

export interface PitchSlide {
  number: number;
  title: string;
  headline: string;
  bullets: string[];
}

export interface PitchDeckDocument {
  companyName: string;
  slides: PitchSlide[];
  markdown: string;
}

export function generateCompanyPitchDeck(
  company: Company,
  product: CompanyProduct,
  docs: CompanyDocument[] = [],
): PitchDeckDocument {
  const { blueprint } = classifyCompanyVertical(company);
  const priceUsd = Math.max(1, Math.round((inferMonthlyPriceCents(company.idea, company.description) ?? 2900) / 100));
  const paidOrders = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid");
  const mission = docs.find((d) => d.kind === "mission");

  const slides: PitchSlide[] = [
    {
      number: 1,
      title: "Title",
      headline: company.name,
      bullets: [
        product.spec?.oneLiner || company.idea.slice(0, 120),
        `Built for ${company.targetCustomer || blueprint.idealCustomerProfile}`,
      ],
    },
    {
      number: 2,
      title: "Problem",
      headline: blueprint.primaryPain,
      bullets: [
        `Target buyer: ${blueprint.idealCustomerProfile}`,
        "Current workaround: manual spreadsheets, fragmented inbox threads, and brittle scripts.",
      ],
    },
    {
      number: 3,
      title: "Solution",
      headline: `${company.name} delivers a turnkey operational product from day one`,
      bullets: (product.spec?.entities ?? []).map(
        (e) => `Structured ${e.plural} management with live workflows and exports`,
      ),
    },
    {
      number: 4,
      title: "Product Live Today",
      headline: `Live at /c/${company.slug} and /c/${company.slug}/app`,
      bullets: [
        `Enabled modules: ${product.features.join(", ") || "core workspace"}`,
        `${product.screens.length} custom product screen(s) shipped`,
      ],
    },
    {
      number: 5,
      title: "Business Model",
      headline: `Subscription pricing anchored around $${priceUsd}/month`,
      bullets: [
        `Vertical starter benchmark: $${blueprint.benchmarks.suggestedStarterPriceUsd}/mo · Pro: $${blueprint.benchmarks.suggestedProPriceUsd}/mo`,
        `Target gross margin: ${blueprint.benchmarks.targetGrossMarginPct}%`,
      ],
    },
    {
      number: 6,
      title: "Traction & Validation",
      headline: `${product.waitlist.length} waitlist signups · ${paidOrders.length} paid orders`,
      bullets: [
        `${product.customers.length} registered product customer(s)`,
        `${company.leads.length} outbound/waitlist leads in CRM pipeline`,
      ],
    },
    {
      number: 7,
      title: "Go-To-Market",
      headline: `Primary acquisition via ${blueprint.topChannels.slice(0, 2).join(" & ")}`,
      bullets: blueprint.topChannels,
    },
    {
      number: 8,
      title: "Unit Economics Targets",
      headline: `Target LTV:CAC ${blueprint.benchmarks.targetLtvCacRatio}x`,
      bullets: [
        `Target payback: <= ${blueprint.benchmarks.maxPaybackMonths} months`,
        `Monthly churn ceiling: <= ${blueprint.benchmarks.maxMonthlyChurnPct}%`,
      ],
    },
    {
      number: 9,
      title: "Trust & Compliance",
      headline: "Built-in operational safeguards",
      bullets: blueprint.complianceChecklist,
    },
    {
      number: 10,
      title: "Next 30 Days",
      headline: mission ? "Executing the CEO 30-day plan" : "Scale customer conversations & paid conversions",
      bullets: blueprint.onboardingMilestones,
    },
  ];

  const markdown = [
    `# ${company.name} — 10-Slide Pitch Deck`,
    "",
    ...slides.flatMap((s) => [
      `## Slide ${s.number}: ${s.title}`,
      `**${s.headline}**`,
      ...(s.bullets.length ? s.bullets.map((b) => `- ${b}`) : ["- Core product capabilities ready"]),
      "",
    ]),
  ].join("\n");

  return { companyName: company.name, slides, markdown };
}
