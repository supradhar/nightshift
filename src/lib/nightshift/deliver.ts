import nodemailer from "nodemailer";
import { nightshift } from "./store";
import { newId } from "./ids";
import type { AccountConnections, AdCampaign, MailMode, SentEmail, SocialPlatform } from "./types";

export interface MailConfig {
  resendApiKey?: string;
  smtpHost?: string;
  smtpPort?: string;
  smtpUser?: string;
  smtpPass?: string;
  smtpFrom?: string;
  discordWebhookUrl?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  socialWebhookUrl?: string;
  adsWebhookUrl?: string;
}

export interface SocialItem {
  platform: SocialPlatform;
  body: string;
}

export async function connectionsFor(userId: string): Promise<MailConfig> {
  const saved = await nightshift.getConnections(userId);
  return {
    resendApiKey: saved?.resendApiKey || process.env.RESEND_API_KEY,
    smtpHost: saved?.smtpHost || process.env.SMTP_HOST,
    smtpPort: saved?.smtpPort || process.env.SMTP_PORT,
    smtpUser: saved?.smtpUser || process.env.SMTP_USER,
    smtpPass: saved?.smtpPass || process.env.SMTP_PASS,
    smtpFrom: saved?.smtpFrom || process.env.SMTP_FROM || process.env.SMTP_USER,
    discordWebhookUrl: saved?.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL,
    telegramBotToken: saved?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN,
    telegramChatId: saved?.telegramChatId || process.env.TELEGRAM_CHAT_ID,
    socialWebhookUrl: saved?.socialWebhookUrl || process.env.SOCIAL_WEBHOOK_URL,
    adsWebhookUrl: saved?.adsWebhookUrl || process.env.ADS_WEBHOOK_URL,
  };
}

export function isDiscordWebhook(url?: string) {
  return Boolean(url && /discord(?:app)?\.com\/api\/webhooks\//i.test(url));
}

export function hasFreePublish(cfg: MailConfig) {
  return Boolean(cfg.discordWebhookUrl || (cfg.telegramBotToken && cfg.telegramChatId) || isDiscordWebhook(cfg.socialWebhookUrl));
}

export function publishLabel(cfg: MailConfig): string {
  const parts: string[] = [];
  if (cfg.discordWebhookUrl || isDiscordWebhook(cfg.socialWebhookUrl)) parts.push("Discord");
  if (cfg.telegramBotToken && cfg.telegramChatId) parts.push("Telegram");
  if (cfg.socialWebhookUrl && !isDiscordWebhook(cfg.socialWebhookUrl)) parts.push("webhook");
  return parts.length ? parts.join(" + ") : "Workspace only";
}

export function mailDeliveryMode(cfg: MailConfig): MailMode {
  if (cfg.resendApiKey) return "resend";
  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) return "smtp";
  return "outbox";
}

export function publicConnections(c?: AccountConnections | null) {
  const cfg = {
    resend: Boolean(c?.resendApiKey || process.env.RESEND_API_KEY),
    smtp: Boolean((c?.smtpHost || process.env.SMTP_HOST) && (c?.smtpUser || process.env.SMTP_USER) && (c?.smtpPass || process.env.SMTP_PASS)),
    social: Boolean(
      c?.discordWebhookUrl ||
        process.env.DISCORD_WEBHOOK_URL ||
        (c?.telegramBotToken && c?.telegramChatId) ||
        (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) ||
        c?.socialWebhookUrl ||
        process.env.SOCIAL_WEBHOOK_URL,
    ),
    ads: Boolean(c?.adsWebhookUrl || process.env.ADS_WEBHOOK_URL || c?.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL),
    smtpHost: c?.smtpHost || process.env.SMTP_HOST || "",
    smtpPort: c?.smtpPort || process.env.SMTP_PORT || "587",
    smtpUser: c?.smtpUser || process.env.SMTP_USER || "",
    smtpFrom: c?.smtpFrom || process.env.SMTP_FROM || "",
    discordWebhookUrl: c?.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL || "",
    telegramChatId: c?.telegramChatId || process.env.TELEGRAM_CHAT_ID || "",
    socialWebhookUrl: c?.socialWebhookUrl || process.env.SOCIAL_WEBHOOK_URL || "",
    adsWebhookUrl: c?.adsWebhookUrl || process.env.ADS_WEBHOOK_URL || "",
    hasSmtpPass: Boolean(c?.smtpPass || process.env.SMTP_PASS),
    hasResend: Boolean(c?.resendApiKey || process.env.RESEND_API_KEY),
    hasTelegram: Boolean((c?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN) && (c?.telegramChatId || process.env.TELEGRAM_CHAT_ID)),
    hasDiscord: Boolean(c?.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL),
  };
  return cfg;
}

function displayName(fromName?: string) {
  return (fromName || "Nightshift").replace(/[<>]/g, "").slice(0, 80);
}

function resendFrom(cfg: MailConfig, fromName?: string) {
  return cfg.smtpFrom || `${displayName(fromName)} <noreply@resend.dev>`;
}

function smtpFrom(cfg: MailConfig, fromName?: string) {
  if (cfg.smtpFrom) return cfg.smtpFrom;
  if (fromName && cfg.smtpUser) return `${displayName(fromName)} <${cfg.smtpUser}>`;
  return cfg.smtpUser;
}

async function sendViaResend(cfg: MailConfig, msg: { to: string; subject: string; text: string; fromName?: string }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.resendApiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: resendFrom(cfg, msg.fromName),
      to: [msg.to],
      subject: msg.subject,
      text: msg.text,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

async function sendViaSmtp(cfg: MailConfig, msg: { to: string; subject: string; text: string; fromName?: string }) {
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: Number(cfg.smtpPort ?? 587),
    secure: process.env.SMTP_SECURE === "true" || cfg.smtpPort === "465",
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
  });
  await transporter.sendMail({ from: smtpFrom(cfg, msg.fromName), to: msg.to, subject: msg.subject, text: msg.text });
}

/** Delivers if Resend or SMTP is set; always records a Sent row on the company. */
export async function deliverAndRecord(
  companyId: string,
  userId: string,
  msg: { to: string; subject: string; text: string; fromName?: string },
): Promise<SentEmail> {
  const cfg = await connectionsFor(userId);
  const mode = mailDeliveryMode(cfg);
  let delivered = false;
  if (mode === "resend") {
    await sendViaResend(cfg, msg);
    delivered = true;
  } else if (mode === "smtp") {
    await sendViaSmtp(cfg, msg);
    delivered = true;
  }
  const row: SentEmail = {
    id: newId(),
    to: msg.to,
    subject: msg.subject,
    body: msg.text,
    mode,
    delivered,
    sentAt: new Date().toISOString(),
  };
  await nightshift.mutateCompany(companyId, (c) => {
    c.sent.unshift(row);
    c.sent = c.sent.slice(0, 300);
  });
  return row;
}

export async function postWebhook(url: string | undefined, payload: unknown): Promise<boolean> {
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function clip(text: string, max: number) {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

async function postDiscord(url: string, content: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: clip(content, 2000) }),
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function postTelegram(token: string, chatId: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: clip(text, 4000), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function discordUrl(cfg: MailConfig) {
  if (cfg.discordWebhookUrl) return cfg.discordWebhookUrl;
  if (isDiscordWebhook(cfg.socialWebhookUrl)) return cfg.socialWebhookUrl;
  return undefined;
}

function genericHook(cfg: MailConfig) {
  if (cfg.socialWebhookUrl && !isDiscordWebhook(cfg.socialWebhookUrl)) return cfg.socialWebhookUrl;
  return undefined;
}

function socialLine(company: string, item: SocialItem) {
  const tag = item.platform === "x" ? "X" : item.platform === "linkedin" ? "LinkedIn" : item.platform === "instagram" ? "Instagram" : "Post";
  return `**${company} · ${tag}**\n${item.body}`;
}

/** Push each post to Discord, Telegram, and/or a generic hook. One message per post so free tools don't need a loop. */
export async function publishSocial(cfg: MailConfig, meta: { company: string; slug: string }, items: SocialItem[]): Promise<string[]> {
  const sent = new Set<string>();
  if (!items.length) return [];
  const discord = discordUrl(cfg);
  const hook = genericHook(cfg);

  for (const item of items) {
    const text = socialLine(meta.company, item);
    if (discord && (await postDiscord(discord, text))) sent.add("Discord");
    if (cfg.telegramBotToken && cfg.telegramChatId && (await postTelegram(cfg.telegramBotToken, cfg.telegramChatId, text))) sent.add("Telegram");
    if (hook && (await postWebhook(hook, { company: meta.company, slug: meta.slug, platform: item.platform, body: item.body }))) sent.add("webhook");
  }
  return [...sent];
}

function adsBlock(company: string, c: AdCampaign) {
  return `**${company} · ${c.channel === "meta" ? "Meta" : "Google"} ad**\n${c.name}\nHeadline: ${c.headline}\n${c.primaryText}\nBudget: $${c.dailyBudget}/day\nTargeting: ${c.targeting}`;
}

export async function publishAds(cfg: MailConfig, meta: { company: string; slug: string }, campaigns: AdCampaign[]): Promise<string[]> {
  const sent = new Set<string>();
  if (!campaigns.length) return [];
  const discord = discordUrl(cfg);

  for (const c of campaigns) {
    const text = adsBlock(meta.company, c);
    if (discord && (await postDiscord(discord, text))) sent.add("Discord");
    if (cfg.telegramBotToken && cfg.telegramChatId && (await postTelegram(cfg.telegramBotToken, cfg.telegramChatId, text))) sent.add("Telegram");
  }
  if (cfg.adsWebhookUrl && (await postWebhook(cfg.adsWebhookUrl, { company: meta.company, slug: meta.slug, campaigns }))) sent.add("webhook");
  return [...sent];
}

export async function sendPublishTest(cfg: MailConfig, company: string): Promise<{ ok: boolean; via: string[]; error?: string }> {
  const items: SocialItem[] = [{ platform: "other", body: `Test from Nightshift for ${company}. If you see this, Discord/Telegram is working.` }];
  const via = await publishSocial(cfg, { company, slug: "test" }, items);
  if (via.length) return { ok: true, via };
  if (!discordUrl(cfg) && !(cfg.telegramBotToken && cfg.telegramChatId) && !genericHook(cfg)) {
    return { ok: false, via: [], error: "Add a Discord webhook or Telegram bot first (both are free). Zapier Catch Hook is paid — skip it." };
  }
  return { ok: false, via: [], error: "The destination rejected the test. Check the webhook URL or Telegram chat id." };
}
