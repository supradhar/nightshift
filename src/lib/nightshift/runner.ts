import { reviews } from "@/lib/reviews/store";
import { AGENT_BY_KEY, type AgentContext } from "./agents";
import { aiMode, generate } from "./ai";
import { nightshift } from "./store";
import { TIER_BY_KEY, isUnlimitedAccount } from "./tiers";
import { connectionsFor, deliverAndRecord, publishAds, publishSocial } from "./deliver";
import { leadStep, sendMarketingRound, syncWaitlistIntoLeads } from "./marketing";
import { newId } from "./ids";
import { stripMdDecorations } from "./product/pricing";
import { cadenceScheduleLabel, companyAutoRun, companyCadence, type AdCampaign, type AgentKey, type AgentTask, type Company, type SocialPlatform, type TaskTrigger } from "./types";

const MAX_SUPPORT_PER_RUN = 5;
const CYCLE_KEYS: AgentKey[] = ["ceo", "research", "engineer", "competitors", "social", "outreach", "support", "ads", "finance"];

export interface RunOptions {
  trigger: TaskTrigger;
  /** Whether this run consumes a credit (manual runs do; runs inside a cycle are covered by the cycle). */
  charge: boolean;
}

export class RunError extends Error {}

function dateLabel(tz: string) {
  try {
    return new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz });
  } catch {
    return new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
}

/** Local date (YYYY-MM-DD) and hour for a timezone; falls back to UTC on bad zones. */
export function localClock(tz: string): { date: string; hour: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) % 24 };
  } catch {
    const d = new Date();
    return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
  }
}

/** First prose line of a Markdown document (skips headings, tables and fenced code), lightly de-formatted. */
function summarize(markdown: string): string {
  let inCode = false;
  let first = "";
  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !line || line.startsWith("#") || line.startsWith("|")) continue;
    first = line;
    break;
  }
  first = first
    .replace(/^([-*•]|\d+[.)])\s+/, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/^>\s*/, "")
    .trim();
  return first.length > 180 ? `${first.slice(0, 177)}...` : first || "Completed.";
}

function titleOf(markdown: string, fallback: string): string {
  const m = markdown.match(/^#\s+(.+)$/m);
  return (m?.[1] ?? fallback).trim().slice(0, 120);
}

function codeBlocks(markdown: string): string[] {
  return [...markdown.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1].trim()).filter(Boolean);
}

/** Models invent "[Your Name]" even when told not to. */
export function scrubSupportReply(text: string, companyName: string): string {
  const sign = `${companyName} support`;
  let out = text
    .replace(/\[Your Name\]/gi, sign)
    .replace(/\[Your Company\]/gi, companyName)
    .replace(/\[Company Name\]/gi, companyName)
    .replace(/\[Name\]/gi, companyName)
    .replace(/^[ \t]*Your Name[ \t]*$/gim, sign)
    .replace(/\bTODO\b/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!new RegExp(companyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(out.slice(-160))) {
    out = `${out.replace(/\s+$/, "")}\n\nBest,\n${sign}`;
  }
  return out;
}

function platformFromHeading(heading: string, index: number): SocialPlatform {
  const s = heading.toLowerCase();
  if (s.includes("linkedin")) return "linkedin";
  if (s.includes("instagram")) return "instagram";
  if (/\bx\b/.test(s) || s.includes("twitter")) return "x";
  return (["x", "x", "x", "linkedin", "instagram"] as SocialPlatform[])[index] ?? "other";
}

function stripTags(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scrubScripts(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

/** Only accept a full HTML document from the model. Fragments and markdown must not overwrite a live site. */
function extractDocumentHtml(text: string): string | null {
  let out = text.trim();
  const fences = [...out.matchAll(/```(?:html)?\s*([\s\S]*?)```/gi)];
  if (fences.length) {
    const withDoc = fences.find((f) => /<!doctype\s+html|<html[\s>]/i.test(f[1]));
    out = (withDoc?.[1] ?? fences[0][1]).trim();
  }
  const start = out.search(/<!doctype\s+html|<html[\s>]/i);
  if (start < 0) return null;
  out = out.slice(start);
  const end = out.search(/<\/html>/i);
  if (end >= 0) out = out.slice(0, end + 7);
  out = scrubScripts(out);
  if (!/<html[\s>]/i.test(out) && !/<!doctype/i.test(out)) return null;
  if (out.length < 400) return null;
  return out;
}

function sanitizeHtml(html: string): string {
  let out = html.trim();
  const fence = out.match(/^```(?:html)?\s*([\s\S]*?)```\s*$/i);
  if (fence) out = fence[1].trim();
  out = scrubScripts(out);
  if (!/<html[\s>]/i.test(out)) out = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${out}</body></html>`;
  return out;
}

async function buildContext(company: Company): Promise<AgentContext> {
  const docs = await nightshift.listDocuments(company.id);
  const latest = new Map<string, (typeof docs)[number]>();
  for (const d of docs) if (!latest.has(d.kind)) latest.set(d.kind, d);
  const tasks = await nightshift.listTasks(company.id, 12);
  return {
    company,
    docs: [...latest.values()],
    dateLabel: dateLabel(company.timezone),
    recent: tasks.filter((t) => t.status === "done" && t.summary).map((t) => `${AGENT_BY_KEY[t.agent].name}: ${t.summary}`),
  };
}

export async function creditState(userId: string) {
  const user = await reviews.getUser(userId);
  const sub = await nightshift.getSubscription(userId);
  const tier = TIER_BY_KEY[sub.tier];
  const unlimited = Boolean(user && isUnlimitedAccount(user.email));
  return {
    tier,
    unlimited,
    used: sub.creditsUsed,
    included: tier.credits,
    remaining: unlimited ? Number.POSITIVE_INFINITY : Math.max(0, tier.credits - sub.creditsUsed),
  };
}

async function charge(company: Company, amount: number) {
  const state = await creditState(company.userId);
  if (state.remaining < amount) throw new RunError("No credits left this month. Upgrade your plan to keep the agents running.");
  if (!state.unlimited) await nightshift.useCredits(company.userId, amount);
}

function refreshStatus(c: Company): Company["status"] {
  if (c.ledger.some((e) => e.kind === "revenue")) return "live";
  if (c.websiteStatus === "live") return "shipping";
  if (c.lastCycleAt) return "building";
  return c.status;
}

/** Runs one agent for a company and records a task + document. */
export async function runAgent(companyId: string, agentKey: AgentKey, opts: RunOptions): Promise<AgentTask> {
  const company = await nightshift.getCompany(companyId);
  if (!company) throw new RunError("Company not found.");
  const agent = AGENT_BY_KEY[agentKey];
  if (!agent) throw new RunError("Unknown agent.");
  if (await nightshift.hasRunningTask(companyId, agentKey)) throw new RunError(`${agent.name} is already running.`);

  const state = await creditState(company.userId);
  if (agent.premium && !state.tier.ads && !state.unlimited) {
    throw new RunError(`${agent.name} is included from the Pro plan up.`);
  }
  if (opts.charge) await charge(company, 1);

  const task = await nightshift.startTask({
    companyId,
    agent: agentKey,
    title: `${agent.name}: ${agent.document === "website_spec" ? "ship product" : "cycle work"}`,
    trigger: opts.trigger,
    credits: opts.charge ? 1 : 0,
  });

  try {
    const ctx = await buildContext(company);
    const actions: string[] = [];
    let generated: string | null = null;
    if (agentKey !== "engineer") {
      generated = await generate({ system: agent.system, prompt: agent.prompt(ctx), maxTokens: 2200 });
      if (generated == null && aiMode() !== "draft") {
        actions.push("The model timed out or failed; used the structured draft so the cycle could continue. Re-run this agent when the API is healthy.");
      }
    }
    let output = generated ?? agent.draft(ctx);
    let summary: string | undefined;

    if (agentKey === "engineer") {
      const { ensureProvisioned, publishLanding, stackHealth, recordHealth } = await import("./product/provision");
      const { productStore } = await import("./product/store");
      const { seedWorkIfEmpty, workCopy } = await import("./product/work");
      await ensureProvisioned(company);
      await seedWorkIfEmpty(company);
      const existingLanding = (await productStore.readLanding(company.slug)) || company.websiteHtml || "";
      const liveText = existingLanding ? stripTags(existingLanding).slice(0, 1600) : "";
      const first = await generate({
        system: agent.system,
        prompt:
          agent.prompt(ctx) +
          (liveText
            ? `\n\nCurrent live page (improve this; do not revert to a generic overnight-run template):\n${liveText}`
            : ""),
        maxTokens: 3500,
        timeoutMs: 110_000,
        temperature: 0.55,
      });
      let html = first ? extractDocumentHtml(first) : null;
      if (!html && aiMode() !== "draft") {
        const retry = await generate({
          system: agent.system,
          prompt: `Company: ${company.name}\nIdea: ${company.idea.slice(0, 1500)}\nCustomer: ${company.targetCustomer || "the people this is for"}\nPrice: monthly plan on /c/${company.slug}/checkout\nWorking product: /c/${company.slug}/app\n\nOutput a complete HTML5 landing page (doctype, html, head with a <style> tag, body). Specific headline for this idea. Hero CTA to #join plus a link to /c/${company.slug}/app labelled Open the product. Problem, three how-it-works steps, pricing, 4 FAQ, footer. No scripts, no markdown fences.`,
          maxTokens: 2800,
          timeoutMs: 90_000,
          temperature: 0.4,
        });
        html = retry ? extractDocumentHtml(retry) : null;
        if (html) actions.push("First model call failed; published the retry.");
      }

      const copy = workCopy(company.idea, company.name);
      const productAfter = (await productStore.get(company.slug))!;
      const openN = productAfter.workItems.filter((w) => w.status === "open").length;
      const doneN = productAfter.workItems.filter((w) => w.status === "done").length;
      const liveLine = `${company.name}'s ${copy.productTitle} is now live at /c/${company.slug}/app with seeded ${copy.plural} (${openN} ${copy.openNoun}, ${doneN} ${copy.doneNoun}).`;

      const hasLive = Boolean(existingLanding && existingLanding.length > 200);
      if (!html) {
        if (hasLive) {
          actions.push(
            aiMode() === "draft"
              ? `Draft mode: left the marketing site unchanged. ${liveLine}`
              : `The model did not return a full HTML document in time. Left the marketing site unchanged instead of overwriting it with a template.`,
          );
          actions.push(liveLine);
          summary = liveLine;
          output = `# ${copy.productTitle} is live\n\n${liveLine}\n\n- Dashboard: \`/c/${company.slug}/app\`\n- Marketing site (unchanged): \`/c/${company.slug}\`\n- Checkout: \`/c/${company.slug}/checkout\`\n\nThe dashboard does not depend on the model. Re-run Engineer to refresh the marketing page when the API is healthy.`;
          await nightshift.mutateCompany(companyId, (c) => {
            c.websiteStatus = "live";
          });
        } else {
          html = sanitizeHtml(agent.draft(ctx));
          actions.push("First deploy used the structured landing template because the model did not return HTML.");
        }
      }

      if (html) {
        const wired = await publishLanding(company, html, false);
        const product = await productStore.get(company.slug);
        const health = stackHealth(company, product!, wired);
        await recordHealth(company.slug, health);
        if (!health.ok) {
          throw new Error(`Deploy health check failed: ${health.reason ?? "site not taking signups"}`);
        }
        await nightshift.mutateCompany(companyId, (c) => {
          c.websiteHtml = wired;
          c.websiteUpdatedAt = new Date().toISOString();
          c.websiteStatus = "live";
        });
        actions.push(liveLine);
        actions.push(`Marketing site published at /c/${company.slug}. Health check passed.`);
        summary = liveLine;
        output = `# ${copy.productTitle} is live\n\n${liveLine}\n\n- Dashboard: \`/c/${company.slug}/app\`\n- Marketing site: \`/c/${company.slug}\`\n- Checkout: \`/c/${company.slug}/checkout\`\n- Admin: \`/c/${company.slug}/admin\`\n- Size: ${(wired.length / 1024).toFixed(1)} KB\n- Waitlist form posts to this server (not a dead mailto)\n- Health: ${health.waitlist} waitlist, ${health.customers} customers, ${health.orders} orders\n\nDownload the repo ZIP from the Stack tab if you want to host this elsewhere. Nightshift does not take a cut of company revenue.`;
      }
    }

    if (agentKey === "social") {
      const parsed = [...output.matchAll(/###\s*([^\n]+)\n```[a-z]*\n([\s\S]*?)```/g)];
      const items = parsed.length
        ? parsed.map((m, i) => ({ platform: platformFromHeading(m[1], i), body: m[2].trim() }))
        : codeBlocks(output).map((body, i) => ({ platform: platformFromHeading("", i), body }));
      summary = items.length ? `Published ${items.length} posts to the company social feed.` : undefined;
      const cfg = await connectionsFor(company.userId);
      const via = items.length ? await publishSocial(cfg, { company: company.name, slug: company.slug }, items) : [];
      const hookOk = via.length > 0;
      if (items.length) {
        await nightshift.mutateCompany(companyId, (c) => {
          for (const item of items) {
            c.posts.unshift({
              id: newId(),
              platform: item.platform,
              body: item.body,
              status: "published",
              publishedAt: new Date().toISOString(),
              webhookOk: hookOk || undefined,
            });
          }
          c.posts = c.posts.slice(0, 200);
        });
        actions.push(
          via.length
            ? `Published ${items.length} posts in Workspace and pushed them to ${via.join(", ")}.`
            : `Published ${items.length} posts in Workspace. Add a free Discord webhook or Telegram bot in Settings to post automatically (Zapier Catch Hook is paid — skip it).`,
        );
      }
    }

    if (agentKey === "outreach") {
      summary = `Wrote a 3-email sequence for ${company.targetCustomer || "the target customer"} plus a waitlist welcome.`;
      const round = await sendMarketingRound(companyId, { output });
      if (round.reason && !round.sent) {
        actions.push(round.reason);
      } else {
        actions.push(
          round.mode === "outbox"
            ? `Queued ${round.sent} marketing email${round.sent === 1 ? "" : "s"} in Sent (waitlist + pasted leads). Connect Resend or SMTP in Settings to deliver to real inboxes.`
            : `Sent ${round.sent} marketing email${round.sent === 1 ? "" : "s"} via ${round.mode}.`,
        );
      }
    }

    if (agentKey === "ads") {
      const blocks = codeBlocks(output);
      const headlines = blocks.map((b) => {
        const headline = stripMdDecorations(b.match(/Headline:\s*(.+)/i)?.[1]?.trim() ?? b.split("\n")[0]?.slice(0, 80) ?? "Campaign");
        const primaryText = stripMdDecorations(
          b.match(/Primary text:\s*([\s\S]+)/i)?.[1]?.trim() ?? b.match(/Description:\s*([\s\S]+)/i)?.[1]?.trim() ?? b,
        );
        return { headline, primaryText: primaryText.slice(0, 500) };
      });
      const meta = headlines.slice(0, 3);
      const google = headlines.slice(3, 4);
      const created: AdCampaign[] = [];
      const ts = new Date().toISOString();
      if (meta.length) {
        created.push({
          id: newId(),
          name: "Meta — interest + broad test",
          channel: "meta",
          status: "live",
          dailyBudget: 5,
        headline: stripMdDecorations(meta[0].headline),
        primaryText: stripMdDecorations(meta.map((m) => m.primaryText).join("\n\n")),
          targeting: company.targetCustomer || "Small-business owners in the niche",
          createdAt: ts,
          launchedAt: ts,
        });
      }
      created.push({
        id: newId(),
        name: "Google Search — exact match",
        channel: "google",
        status: "live",
        dailyBudget: 5,
        headline: stripMdDecorations(google[0]?.headline ?? `${company.name} | ${company.idea.slice(0, 30)}`),
        primaryText: stripMdDecorations(google[0]?.primaryText ?? `Set up in minutes. ${company.idea}. Free trial.`),
        targeting: `"${company.idea.toLowerCase()}" and related problem keywords`,
        createdAt: ts,
        launchedAt: ts,
      });
      const cfg = await connectionsFor(company.userId);
      const via = await publishAds(cfg, { company: company.name, slug: company.slug }, created);
      await nightshift.mutateCompany(companyId, (c) => {
        c.campaigns = [...created, ...c.campaigns.filter((x) => x.status === "paused")].slice(0, 50);
      });
      summary = `Launched ${created.length} campaigns in the Ads workspace ($10/day test).`;
      actions.push(
        via.length
          ? `Campaigns are live in Workspace and were sent to ${via.join(", ")}.`
          : "Campaigns are live in Workspace. Download the CSV into Google Ads, or add Discord/Telegram in Settings. Nightshift does not spend ad budget.",
      );
    }

    if (agentKey === "support") {
      const fresh = await nightshift.getCompany(companyId);
      const waiting = (fresh?.inbox ?? []).filter((m) => !m.draftReply).slice(0, MAX_SUPPORT_PER_RUN);
      for (const msg of waiting) {
        const reply = scrubSupportReply(
          (await generate({
            system: agent.system,
            prompt: `Company: ${company.name}. Idea: ${company.idea}.\n\nSupport playbook:\n${output.slice(0, 3000)}\n\nCustomer message from ${msg.from}:\n"""${msg.body}"""\n\nWrite the reply email body only (no subject), under 120 words. Sign off as "${company.name} support". Never use placeholders like [Your Name].`,
            maxTokens: 400,
          })) ??
            `Hi ${msg.from.split("@")[0] || "there"},\n\nThanks for getting in touch. Here is the short answer: ${company.name} handles ${company.idea.toLowerCase()} automatically and sends you a summary, so this is exactly the kind of question we can help with.\n\nCould you tell me a little more about your set-up so I can give you a precise answer? Reply to this email and I will get back to you within one business day.\n\nBest,\n${company.name} support`,
          company.name,
        );
        await nightshift.mutateCompany(companyId, (c) => {
          const m = c.inbox.find((x) => x.id === msg.id);
          if (m) {
            m.draftReply = reply;
            m.draftedAt = new Date().toISOString();
          }
        });
      }
      await nightshift.mutateCompany(companyId, (c) => {
        for (const m of c.inbox) {
          if (m.draftReply && !m.sentAt) m.draftReply = scrubSupportReply(m.draftReply, company.name);
        }
      });
      if (waiting.length) actions.push(`Drafted replies to ${waiting.length} inbox message${waiting.length === 1 ? "" : "s"}.`);
      summary = waiting.length
        ? `Updated the support playbook and drafted ${waiting.length} repl${waiting.length === 1 ? "y" : "ies"} for your review.`
        : "Updated the support playbook and FAQ. Inbox is clear.";
    }

    await nightshift.addDocument({
      companyId,
      kind: agent.document,
      title: titleOf(output, `${agent.name} report`),
      content: output,
      agent: agentKey,
    });
    await nightshift.mutateCompany(companyId, (c) => {
      c.agents[agentKey] = { ...c.agents[agentKey], lastRunAt: new Date().toISOString() };
      c.status = refreshStatus(c);
    });
    return (await nightshift.finishTask(task.id, { status: "done", summary: summary ?? summarize(output), output, actions }))!;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[nightshift] ${agent.name} failed for ${company.name}:`, message);
    return (await nightshift.finishTask(task.id, { status: "failed", error: message }))!;
  }
}

async function writeReport(company: Company, kind: "morning_plan" | "evening_summary", trigger: TaskTrigger): Promise<AgentTask> {
  const label = kind === "morning_plan" ? "Morning plan" : "Evening summary";
  const task = await nightshift.startTask({ companyId: company.id, agent: "ceo", title: `CEO: ${label.toLowerCase()}`, trigger, credits: 0 });
  try {
    // Report on everything since the previous cycle finished (or the last 24h for a brand-new company).
    const since = company.lastCycleAt ? Date.parse(company.lastCycleAt) : Date.now() - 24 * 3_600_000;
    const tasks = (await nightshift.listTasks(company.id, 60)).filter((t) => t.id !== task.id && Date.parse(t.startedAt) >= since);
    const ctx = await buildContext(company);
    const activity = tasks
      .map((t) => `- ${AGENT_BY_KEY[t.agent].name}: ${t.status === "done" ? t.summary : `${t.status}${t.error ? ` (${t.error})` : ""}`}${t.actions?.length ? ` [${t.actions.join("; ")}]` : ""}`)
      .join("\n");
    const inboxWaiting = company.inbox.filter((m) => m.draftReply).length;
    const leadsLeft = company.leads.filter((l) => !l.contactedAt).length;
    const prompt =
      kind === "morning_plan"
        ? `${activityBrief(ctx)}\n\nLast cycle activity:\n${activity || "- (nothing ran)"}\n\nInbox replies awaiting the owner's approval: ${inboxWaiting}. Leads not yet contacted: ${leadsLeft}.\n\nWrite the founder's plan for today. Use these headings exactly:\n## What happened\n## Top 3 things only you can do today\n## What the agents will do next\n## One question to answer\nThe first section covers this cycle, not "overnight". Number the top 3 as 1/2/3 with a time estimate each. Do not use the words overnight, tonight, or last night. Under 350 words.`
        : `${activityBrief(ctx)}\n\nToday's activity:\n${activity || "- (nothing ran)"}\n\nWrite the evening summary: what got done, what changed in the numbers, what is blocked, and what the next cycle will do. Under 250 words.`;
    const generated = await generate({ system: AGENT_BY_KEY.ceo.system, prompt, maxTokens: 1200 });
    const output = scrubCycleCopy(generated ?? draftReport(company, kind, tasks, { inboxWaiting, leadsLeft }));
    await nightshift.addDocument({ companyId: company.id, kind, title: `${label}: ${ctx.dateLabel}`, content: output, agent: "ceo" });
    const done = (await nightshift.finishTask(task.id, { status: "done", summary: summarize(output), output }))!;

    if (kind === "morning_plan" || kind === "evening_summary") {
      const owner = await reviews.getUser(company.userId);
      if (owner) {
        const subject = kind === "morning_plan" ? `${company.name}: your morning plan` : `${company.name}: evening summary`;
        await deliverAndRecord(company.id, company.userId, {
          to: owner.email,
          subject,
          text: output,
          fromName: company.name,
        }).catch(() => undefined);
      }
    }
    return done;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return (await nightshift.finishTask(task.id, { status: "failed", error: message }))!;
  }
}

/** Models still title morning plans "overnight" even when the cycle ran during the day. */
export function scrubCycleCopy(text: string): string {
  return text
    .replace(/^(#{1,3}\s*)what happened overnight\s*$/gim, "$1What happened")
    .replace(/^(#{1,3}\s*)what the agents will do tonight\s*$/gim, "$1What the agents will do next")
    .replace(/^(#{1,3}\s*)overnight(?:\s+work|\s+update|\s+summary)?\s*$/gim, "$1What happened");
}

function activityBrief(ctx: AgentContext) {
  const c = ctx.company;
  return `Company: ${c.name}\nIdea: ${c.idea}\nTarget customer: ${c.targetCustomer}\nStage: ${c.status}; website: ${c.websiteStatus}\nPublic product: /c/${c.slug} (waitlist + checkout)\nToday: ${ctx.dateLabel}`;
}

function draftReport(
  company: Company,
  kind: "morning_plan" | "evening_summary",
  tasks: AgentTask[],
  extra: { inboxWaiting: number; leadsLeft: number },
): string {
  const done = tasks.filter((t) => t.status === "done");
  const failed = tasks.filter((t) => t.status === "failed");
  const lines = done.map((t) => `- **${AGENT_BY_KEY[t.agent].name}**: ${t.summary}${t.actions?.length ? ` (${t.actions.join("; ")})` : ""}`);
  if (kind === "morning_plan") {
    return `# Morning plan for ${company.name}

## What happened
${done.length ? `${done.length} agent task${done.length === 1 ? "" : "s"} finished.` : "The agents have not run yet; start a cycle from the dashboard."} ${failed.length ? `${failed.length} failed and will retry on the next cycle.` : ""}
${lines.join("\n")}

## Top 3 things only you can do today
1. Read the mission document and correct anything the agents got wrong about the customer or the offer (15 min).
2. ${extra.leadsLeft ? `Review the ${extra.leadsLeft} uncontacted leads (waitlist joiners are emailed automatically; pasted leads go out as soon as you add them) (20 min).` : `Share /c/${company.slug} so waitlist signups get a welcome email, or paste a list in Workspace (20 min).`}
3. ${extra.inboxWaiting ? `Approve and send the ${extra.inboxWaiting} drafted support repl${extra.inboxWaiting === 1 ? "y" : "ies"} (10 min).` : "Post today's first social draft and reply to every comment (15 min)."}

## What the agents will do next
- Refresh research and competitor notes, write the next posts and outreach, update the finance report and the landing page.

## One question to answer
Who is the single most likely first paying customer, by name, and what would make them say yes this week?`;
  }
  return `# Evening summary for ${company.name}

## Done today
${lines.length ? lines.join("\n") : "- No agent activity today."}

## Numbers
- Leads contacted: ${company.leads.filter((l) => l.contactedAt).length} of ${company.leads.length}.
- Inbox: ${company.inbox.length} message${company.inbox.length === 1 ? "" : "s"}, ${extra.inboxWaiting} with a drafted reply.
- Ledger entries: ${company.ledger.length}.

## Blocked
${failed.length ? failed.map((t) => `- ${AGENT_BY_KEY[t.agent].name}: ${t.error}`).join("\n") : "- Nothing blocked."}

## Next run
- ${nextCycleLine(company)}`;
}

function nextCycleLine(company: Company): string {
  if (!companyAutoRun(company)) return "Auto-run is off. Start a cycle from the dashboard when you want the team to work.";
  const cadence = companyCadence(company);
  if (cadence === "nightly") return `The next cycle starts at ${String(company.runHour).padStart(2, "0")}:00 ${company.timezone}.`;
  if (cadence === "hourly") return "The next cycle starts within the hour.";
  if (cadence === "every4h") return "The next cycle starts within four hours.";
  return `24/7 auto is on (${cadenceScheduleLabel(company)}). The next cycle starts about 15 minutes after this one finishes.`;
}

/** Full agent cycle: every enabled agent, then the morning plan. Costs one credit. */
export async function runCycle(companyId: string, trigger: TaskTrigger): Promise<{ ran: number; error?: string }> {
  const company = await nightshift.getCompany(companyId);
  if (!company) return { ran: 0, error: "Company not found." };
  await nightshift.mutateCompany(companyId, (c) => {
    c.pendingCycleAt = undefined;
  });
  if (await nightshift.hasRunningTask(companyId)) return { ran: 0, error: "A cycle is already running." };

  try {
    await charge(company, 1);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start.";
    await nightshift.startTask({ companyId, agent: "ceo", title: "Agent cycle", trigger, credits: 0 }).then((t) =>
      nightshift.finishTask(t.id, { status: "skipped", error: message }),
    );
    return { ran: 0, error: message };
  }

  const state = await creditState(company.userId);
  const mission = await nightshift.latestDocument(companyId, "mission");
  const missionFresh = mission && Date.now() - Date.parse(mission.createdAt) < 7 * 86_400_000 && trigger !== "onboarding";
  let ran = 0;
  for (const key of CYCLE_KEYS) {
    const agent = AGENT_BY_KEY[key];
    const setting = company.agents[agent.key];
    if (!setting?.enabled) continue;
    if (agent.key === "ceo" && missionFresh) continue;
    if (agent.premium && !state.tier.ads && !state.unlimited) continue;
    try {
      await runAgent(companyId, agent.key, { trigger, charge: false });
      ran += 1;
    } catch (err) {
      console.error(`[nightshift] ${agent.name} skipped for ${company.name}:`, err);
    }
  }
  await catchUpWorkspace(companyId, trigger);
  const fresh = (await nightshift.getCompany(companyId))!;
  await writeReport(fresh, "morning_plan", trigger);
  if (eveningSummaryDue(fresh)) {
    await runEveningSummary(companyId, trigger);
  }
  await nightshift.mutateCompany(companyId, (c) => {
    c.lastCycleAt = new Date().toISOString();
    c.lastCycleDate = localClock(c.timezone).date;
    c.status = refreshStatus(c);
  });
  return { ran };
}

const EVENING_HOUR = 18;

export function eveningSummaryDue(c: Company): boolean {
  const { date, hour } = localClock(c.timezone);
  return hour >= EVENING_HOUR && c.lastSummaryDate !== date;
}

/** Email leftover new leads / draft leftover inbox after a cycle that started before they were added. */
async function catchUpWorkspace(companyId: string, trigger: TaskTrigger) {
  await syncWaitlistIntoLeads(companyId);
  const c = await nightshift.getCompany(companyId);
  if (!c) return;
  if (c.agents.outreach?.enabled && c.leads.some((l) => leadStep(l) === 0)) {
    try {
      await runAgent(companyId, "outreach", { trigger, charge: false });
    } catch (err) {
      console.error(`[nightshift] outreach catch-up failed for ${c.name}:`, err);
    }
  }
  const after = await nightshift.getCompany(companyId);
  if (after?.agents.support?.enabled && after.inbox.some((m) => !m.draftReply)) {
    try {
      await runAgent(companyId, "support", { trigger, charge: false });
    } catch (err) {
      console.error(`[nightshift] support catch-up failed for ${c.name}:`, err);
    }
  }
}

export async function runEveningSummary(companyId: string, trigger: TaskTrigger) {
  const company = await nightshift.getCompany(companyId);
  if (!company) return;
  await writeReport(company, "evening_summary", trigger);
  await nightshift.mutateCompany(companyId, (c) => {
    c.lastSummaryDate = localClock(c.timezone).date;
  });
}

export { aiMode, newId };
