import type { Company, CompanyDocument } from "@/lib/nightshift/types";
import { splitIntoThread } from "@/lib/nightshift/comms/social-scheduler";

/**
 * Repurposes Nightshift strategy/research documents into ready-to-publish
 * X threads, LinkedIn posts, Product Hunt launch kits, and newsletter briefs.
 */

export interface RepurposedAssets {
  xThread: string[];
  linkedInPost: string;
  newsletterIssue: string;
  productHuntKit: {
    tagline: string;
    firstComment: string;
    topics: string[];
  };
}

function extractBullets(markdown: string, limit = 5): string[] {
  return markdown
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^[-*]\s+/.test(l))
    .map((l) => l.replace(/^[-*]\s+/, "").replace(/\*\*/g, "").trim())
    .filter((l) => l.length >= 12)
    .slice(0, limit);
}

export function repurposeCompanyAssets(
  company: Pick<Company, "name" | "slug" | "idea" | "targetCustomer">,
  docs: CompanyDocument[],
): RepurposedAssets {
  const mission = docs.find((d) => d.kind === "mission");
  const research = docs.find((d) => d.kind === "market_research");
  const bullets = [
    ...extractBullets(mission?.content ?? "", 3),
    ...extractBullets(research?.content ?? "", 3),
  ].slice(0, 5);

  const corePitch = company.idea.split(/[.!?]/)[0]?.trim() || company.idea.slice(0, 140);
  const audience = company.targetCustomer || "operators";

  const threadSeed = [
    `We built ${company.name} for ${audience}: ${corePitch}.`,
    ...(bullets.length ? bullets : [`Stop stitching spreadsheets together manually every week.`]),
    `Try the live workspace or join the waitlist at /c/${company.slug}.`,
  ].join(" ");

  const xThread = splitIntoThread(threadSeed, 280);

  const linkedInPost = [
    `Why we built ${company.name} for ${audience}:`,
    "",
    corePitch,
    "",
    ...(bullets.length ? ["What changed for early users:", ...bullets.map((b) => `• ${b}`), ""] : []),
    `Explore the product at /c/${company.slug} — feedback welcome.`,
  ].join("\n");

  const newsletterIssue = [
    `# ${company.name} Update: ${corePitch}`,
    "",
    `Built for **${audience}**.`,
    "",
    "## Key Takeaways",
    ...(bullets.length ? bullets.map((b) => `- ${b}`) : [`- ${corePitch}`]),
    "",
    `[Try ${company.name}](/c/${company.slug})`,
  ].join("\n");

  return {
    xThread,
    linkedInPost,
    newsletterIssue,
    productHuntKit: {
      tagline: corePitch.slice(0, 60),
      firstComment: [
        `Hey Product Hunt! I built ${company.name} to help ${audience} solve: ${corePitch}.`,
        bullets.length ? `Highlights:\n${bullets.map((b) => `- ${b}`).join("\n")}` : "",
        `Live sandbox & waitlist: /c/${company.slug}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      topics: ["Productivity", "SaaS", "Automation"],
    },
  };
}
