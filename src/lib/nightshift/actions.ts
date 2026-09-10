"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/reviews/auth";
import type { FormState } from "@/lib/reviews/actions";
import { nightshift } from "./store";
import { creditState, runAgent, runCycle, runEveningSummary, RunError, scrubSupportReply } from "./runner";
import { newId } from "./ids";
import { AGENT_KEYS, CADENCE_GAP_MS, companyCadence, type AgentKey, type Company, type Lead, type RunCadence, type TierKey } from "./types";
import { TIER_BY_KEY } from "./tiers";
import { createStripeCheckoutSession, selfCheckoutEnabled, stripeSecretConfigured, tierCheckoutUrl } from "./billing";
import { extractBriefFiles } from "./brief-files";
import { deliverAndRecord, connectionsFor, sendPublishTest, isDiscordWebhook } from "./deliver";
import { sendMarketingRound, syncWaitlistIntoLeads } from "./marketing";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_IN_TEXT = /[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+/;
const HOME = "/nightshift/dashboard";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function validTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(HOME)}`);
  return user;
}

async function ownedCompany(id: string): Promise<{ company: Company; userId: string } | null> {
  const user = await requireUser();
  const company = await nightshift.getCompany(id);
  if (!company || company.userId !== user.id) return null;
  return { company, userId: user.id };
}

function parseCadence(raw: string): RunCadence {
  if (raw === "hourly" || raw === "every4h" || raw === "nightly" || raw === "always") return raw;
  return "always";
}

function companyFields(fd: FormData) {
  const name = str(fd, "name").slice(0, 120);
  const idea = str(fd, "idea");
  const description = str(fd, "description");
  const targetCustomer = str(fd, "targetCustomer");
  const timezone = str(fd, "timezone") || "UTC";
  const runHour = Math.min(23, Math.max(0, Number.parseInt(str(fd, "runHour") || "2", 10) || 0));
  const runCadence = parseCadence(str(fd, "runCadence"));
  const autoRun = str(fd, "autoRun") !== "off";
  let externalUrl = str(fd, "externalUrl");
  if (externalUrl && !/^https?:\/\//i.test(externalUrl)) externalUrl = `https://${externalUrl}`;

  if (name.length < 2) return { error: "Give the company a name." } as const;
  if (idea.length < 8) return { error: "Describe the idea — a sentence or as much as you have." } as const;
  if (!validTimezone(timezone)) return { error: "Pick a valid timezone." } as const;
  if (externalUrl) {
    try {
      new URL(externalUrl);
    } catch {
      return { error: "Website URL is not valid." } as const;
    }
  }
  return { value: { name, idea, description, targetCustomer, timezone, runHour, runCadence, autoRun, externalUrl: externalUrl || undefined } } as const;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Run an agent as soon as the company is idle. Retries so a cycle cannot swallow new leads/inbox. */
function kickAgent(companyId: string, agent: AgentKey) {
  after(async () => {
    try {
      for (let i = 0; i < 36; i++) {
        if (!(await nightshift.hasRunningTask(companyId))) {
          await runAgent(companyId, agent, { trigger: "manual", charge: false });
          return;
        }
        await sleep(10_000);
      }
    } catch (err) {
      console.error(`[nightshift] auto ${agent} failed:`, err);
    }
  });
}

function shouldKickCycle(prev: Company, next: { autoRun: boolean; runCadence: RunCadence }): boolean {
  if (!next.autoRun || next.runCadence === "nightly") return false;
  const switchedOn = prev.autoRun === false || companyCadence(prev) === "nightly" || companyCadence(prev) !== next.runCadence;
  if (switchedOn) return true;
  const last = prev.lastCycleAt ? Date.parse(prev.lastCycleAt) : 0;
  const gap = CADENCE_GAP_MS[next.runCadence];
  return Date.now() - (Number.isFinite(last) ? last : 0) >= gap;
}

export async function createCompany(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const existing = await nightshift.listCompanies(user.id);
  const state = await creditState(user.id);
  if (!state.unlimited && existing.length >= state.tier.companies) {
    return {
      error:
        state.tier.key === "free"
          ? "The trial includes one company. Upgrade to run more."
          : `Your ${state.tier.name} plan includes ${state.tier.companies} compan${state.tier.companies === 1 ? "y" : "ies"}. Upgrade to add another.`,
    };
  }
  const parsed = companyFields(fd);
  if ("error" in parsed) return { error: parsed.error };
  const briefs = await extractBriefFiles(fd);
  if ("error" in briefs) return { error: briefs.error };

  const company = await nightshift.createCompany({ userId: user.id, ...parsed.value });
  const { ensureProvisioned, publishLanding } = await import("./product/provision");
  const { landingPageHtml } = await import("./agents");
  await ensureProvisioned(company);
  const html = await publishLanding(company, landingPageHtml(company), true);
  await nightshift.mutateCompany(company.id, (c) => {
    if (briefs.files.length) c.briefFiles.push(...briefs.files);
    c.pendingCycleAt = new Date().toISOString();
    c.websiteHtml = html;
    c.websiteUpdatedAt = new Date().toISOString();
    if (!parsed.value.externalUrl) c.websiteStatus = "under_construction";
  });
  after(async () => {
    await runCycle(company.id, "onboarding");
  });
  redirect(`${HOME}/${company.slug}?welcome=1`);
}

export async function updateCompany(_prev: FormState, fd: FormData): Promise<FormState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  const parsed = companyFields(fd);
  if ("error" in parsed) return { error: parsed.error };
  const briefs = await extractBriefFiles(fd);
  if ("error" in briefs) return { error: briefs.error };
  await nightshift.updateCompany(owned.company.id, {
    ...parsed.value,
    websiteStatus: parsed.value.externalUrl || owned.company.websiteHtml ? "live" : owned.company.websiteStatus,
  });
  if (briefs.files.length) {
    await nightshift.mutateCompany(owned.company.id, (c) => {
      c.briefFiles.push(...briefs.files);
    });
  }
  if (shouldKickCycle(owned.company, parsed.value) && !(await nightshift.hasRunningTask(owned.company.id))) {
    await nightshift.mutateCompany(owned.company.id, (c) => {
      c.pendingCycleAt = new Date().toISOString();
    });
    after(async () => {
      await runCycle(owned.company.id, "schedule").catch((err) => console.error("[nightshift] cadence kick failed:", err));
    });
  }
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  return { ok: true };
}

export async function deleteBriefFile(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return;
  const fileId = str(fd, "fileId");
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.briefFiles = c.briefFiles.filter((f) => f.id !== fileId);
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
}

export async function deleteCompany(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  if (owned) {
    const { productStore } = await import("./product/store");
    await productStore.remove(owned.company.slug);
    await nightshift.deleteCompany(owned.company.id);
  }
  redirect(HOME);
}

export async function toggleAgent(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  const agent = str(fd, "agent") as AgentKey;
  if (!owned || !AGENT_KEYS.includes(agent)) return;
  const enabled = str(fd, "enabled") === "true";
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.agents[agent] = { ...c.agents[agent], enabled };
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
}

export type RunState = { error?: string; started?: string };

export async function runAgentNow(_prev: RunState, fd: FormData): Promise<RunState> {
  const owned = await ownedCompany(str(fd, "id"));
  const agent = str(fd, "agent") as AgentKey;
  if (!owned || !AGENT_KEYS.includes(agent)) return { error: "Company not found." };
  if (await nightshift.hasRunningTask(owned.company.id, agent)) return { error: "That agent is already running." };
  const state = await creditState(owned.userId);
  if (state.remaining < 1) return { error: "No credits left this month. Upgrade to keep going." };

  after(async () => {
    try {
      await runAgent(owned.company.id, agent, { trigger: "manual", charge: true });
    } catch (err) {
      if (!(err instanceof RunError)) console.error("[nightshift] manual run failed:", err);
    }
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  return { started: agent };
}

export async function runCycleNow(_prev: RunState, fd: FormData): Promise<RunState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  if (await nightshift.hasRunningTask(owned.company.id)) return { error: "A cycle is already running." };
  const state = await creditState(owned.userId);
  if (state.remaining < 1) return { error: "No credits left this month. Upgrade to keep going." };

  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.pendingCycleAt = new Date().toISOString();
  });
  after(async () => {
    await runCycle(owned.company.id, "manual");
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  return { started: "cycle" };
}

export async function writeEveningSummaryNow(_prev: RunState, fd: FormData): Promise<RunState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  if (await nightshift.hasRunningTask(owned.company.id, "ceo")) return { error: "The CEO is already writing." };
  after(async () => {
    await runEveningSummary(owned.company.id, "manual");
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  return { started: "summary" };
}

// ---- workspace: leads, inbox, ledger ----

export async function addLeads(_prev: FormState, fd: FormData): Promise<FormState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  const lines = str(fd, "leads")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: "Paste at least one lead." };

  const parsed: Lead[] = [];
  for (const line of lines.slice(0, 200)) {
    const emailMatch = line.match(EMAIL_IN_TEXT);
    if (!emailMatch) continue;
    const email = emailMatch[0].toLowerCase();
    const rest = line
      .replace(emailMatch[0], " ")
      .split(/[,\t;]/)
      .map((p) => p.trim())
      .filter(Boolean);
    parsed.push({ id: newId(), name: rest[0] ?? "", email, company: rest[1] ?? "", source: "paste" });
  }
  if (!parsed.length) return { error: "No valid email addresses found. Use one lead per line: Name, email, Company." };

  await nightshift.mutateCompany(owned.company.id, (c) => {
    const known = new Set(c.leads.map((l) => l.email));
    for (const lead of parsed) {
      if (!known.has(lead.email)) {
        c.leads.push(lead);
        known.add(lead.email);
      }
    }
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
  kickAgent(owned.company.id, "outreach");
  return { ok: true };
}

export async function emailWaitlistNow(_prev: FormState, fd: FormData): Promise<FormState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  await syncWaitlistIntoLeads(owned.company.id);
  try {
    const round = await sendMarketingRound(owned.company.id, { waitlistOnly: true });
    revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
    revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
    if (!round.sent) return { error: round.reason || "Nothing to send." };
    return {
      ok: true,
      message:
        round.mode === "outbox"
          ? `Queued ${round.sent} waitlist email${round.sent === 1 ? "" : "s"} in Sent. Connect Resend or SMTP to deliver to real inboxes.`
          : `Sent ${round.sent} waitlist email${round.sent === 1 ? "" : "s"} via ${round.mode}.`,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not send waitlist email." };
  }
}

export async function deleteLead(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return;
  const leadId = str(fd, "leadId");
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.leads = c.leads.filter((l) => l.id !== leadId);
  });
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
}

export async function addInboxMessage(_prev: FormState, fd: FormData): Promise<FormState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  const from = str(fd, "from").slice(0, 120);
  const body = str(fd, "body").slice(0, 3000);
  if (!from || body.length < 5) return { error: "Add who it is from and what they asked." };
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.inbox.unshift({ id: newId(), from, body, receivedAt: new Date().toISOString() });
    c.inbox = c.inbox.slice(0, 200);
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
  kickAgent(owned.company.id, "support");
  return { ok: true };
}

export async function deleteInboxMessage(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return;
  const messageId = str(fd, "messageId");
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.inbox = c.inbox.filter((m) => m.id !== messageId);
  });
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
}

export async function addLedgerEntry(_prev: FormState, fd: FormData): Promise<FormState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  const kind = str(fd, "kind") === "revenue" ? "revenue" : "expense";
  const label = str(fd, "label").slice(0, 120);
  const amount = Number.parseFloat(str(fd, "amount"));
  const date = str(fd, "date") || new Date().toISOString().slice(0, 10);
  if (!label) return { error: "Describe the entry." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Amount must be a positive number." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Date must be YYYY-MM-DD." };
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.ledger.push({ id: newId(), kind, label, amount: Math.round(amount * 100) / 100, date });
    c.ledger.sort((a, b) => a.date.localeCompare(b.date));
    if (kind === "revenue") c.status = "live";
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
  kickAgent(owned.company.id, "finance");
  return { ok: true };
}

export async function deleteLedgerEntry(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return;
  const entryId = str(fd, "entryId");
  await nightshift.mutateCompany(owned.company.id, (c) => {
    c.ledger = c.ledger.filter((e) => e.id !== entryId);
  });
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
}

export async function sendSupportReply(_prev: FormState, fd: FormData): Promise<FormState> {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  const messageId = str(fd, "messageId");
  const reply = str(fd, "reply");
  const fresh = await nightshift.getCompany(owned.company.id);
  const msg = fresh?.inbox.find((m) => m.id === messageId);
  if (!msg) return { error: "Message not found." };
  if (msg.sentAt) return { error: "This reply was already sent." };
  const text = scrubSupportReply(reply || msg.draftReply || "", owned.company.name);
  if (text.length < 8) return { error: "Write a reply first." };
  const to = EMAIL_RE.test(msg.from) ? msg.from : "";
  if (!to) return { error: "The sender isn’t a valid email, so this can’t be sent. Copy the draft instead." };
  try {
    await deliverAndRecord(owned.company.id, owned.userId, {
      to,
      subject: `Re: your question about ${owned.company.name}`,
      text,
      fromName: owned.company.name,
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not send." };
  }
  await nightshift.mutateCompany(owned.company.id, (c) => {
    const m = c.inbox.find((x) => x.id === messageId);
    if (m) {
      m.draftReply = text;
      m.sentAt = new Date().toISOString();
    }
  });
  revalidatePath(`${HOME}/${owned.company.slug}`, "layout");
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
  return { ok: true };
}

export async function setCampaignStatus(fd: FormData) {
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return;
  const campaignId = str(fd, "campaignId");
  const status = str(fd, "status") === "paused" ? "paused" : str(fd, "status") === "live" ? "live" : "draft";
  await nightshift.mutateCompany(owned.company.id, (c) => {
    const row = c.campaigns.find((x) => x.id === campaignId);
    if (row) {
      row.status = status;
      if (status === "live") row.launchedAt = new Date().toISOString();
    }
  });
  revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
}

export async function saveConnections(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const resendApiKey = str(fd, "resendApiKey");
  const smtpHost = str(fd, "smtpHost");
  const smtpPort = str(fd, "smtpPort").slice(0, 6);
  const smtpUser = str(fd, "smtpUser");
  const smtpPass = str(fd, "smtpPass");
  const smtpFrom = str(fd, "smtpFrom");
  const socialWebhookUrl = str(fd, "socialWebhookUrl");
  const adsWebhookUrl = str(fd, "adsWebhookUrl");
  const discordWebhookUrl = str(fd, "discordWebhookUrl");
  const telegramBotToken = str(fd, "telegramBotToken");
  const telegramChatId = str(fd, "telegramChatId");
  if (discordWebhookUrl && !isDiscordWebhook(discordWebhookUrl)) {
    return { error: "Discord URL should look like https://discord.com/api/webhooks/..." };
  }
  if (socialWebhookUrl) {
    try {
      new URL(socialWebhookUrl);
    } catch {
      return { error: "Optional webhook URL is not valid. Leave it blank — Discord and Telegram don't need it." };
    }
  }
  if (adsWebhookUrl) {
    try {
      new URL(adsWebhookUrl);
    } catch {
      return { error: "Ads webhook URL is not valid." };
    }
  }
  const existing = await nightshift.getConnections(user.id);
  const clearResend = str(fd, "clearResend") === "1";
  const clearSmtp = str(fd, "clearSmtp") === "1";
  const clearTelegram = str(fd, "clearTelegram") === "1";
  await nightshift.saveConnections(user.id, {
    smtpHost,
    smtpPort: smtpPort || "587",
    smtpUser,
    smtpFrom,
    discordWebhookUrl,
    telegramChatId,
    socialWebhookUrl,
    adsWebhookUrl,
    resendApiKey: clearResend ? "" : resendApiKey || existing?.resendApiKey || "",
    smtpPass: clearSmtp ? "" : smtpPass || existing?.smtpPass || "",
    telegramBotToken: clearTelegram ? "" : telegramBotToken || existing?.telegramBotToken || "",
  });
  revalidatePath(HOME, "layout");
  return { ok: true };
}

export async function sendPublishTestNow(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  const cfg = await connectionsFor(user.id);
  const result = await sendPublishTest(cfg, owned.company.name);
  if (!result.ok) return { error: result.error };
  return { ok: true, message: `Test sent via ${result.via.join(", ")}.` };
}

export async function sendTestEmail(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const owned = await ownedCompany(str(fd, "id"));
  if (!owned) return { error: "Company not found." };
  try {
    const row = await deliverAndRecord(owned.company.id, user.id, {
      to: user.email,
      subject: `${owned.company.name}: test email from Nightshift`,
      text: `This is a test from Nightshift for ${owned.company.name}.\n\nIf you received this, delivery is working. If you only see it in Workspace → Sent, connect Resend or SMTP in Settings.`,
      fromName: owned.company.name,
    });
    revalidatePath(`${HOME}/${owned.company.slug}/workspace`);
    return {
      ok: true,
      message: row.delivered ? "Test sent to your login email." : "Queued in Sent (outbox). Add Resend or SMTP to deliver to a real inbox.",
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not send test email." };
  }
}

export async function startCheckout(fd: FormData) {
  const user = await requireUser();
  const key = str(fd, "tier") as TierKey;
  const tier = TIER_BY_KEY[key];
  if (!tier || !tier.price) redirect("/nightshift/dashboard/billing");

  const link = tierCheckoutUrl(tier, user);
  if (link) redirect(link);

  if (stripeSecretConfigured()) {
    const url = await createStripeCheckoutSession(user, tier);
    redirect(url);
  }

  if (selfCheckoutEnabled()) {
    await nightshift.setTier(user.id, tier.key);
    redirect("/nightshift/dashboard/billing?activated=1");
  }

  redirect("/nightshift/dashboard/billing?need_stripe=1");
}
