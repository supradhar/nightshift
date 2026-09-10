import nodemailer from "nodemailer";
import { nightshift } from "./store";
import { newId } from "./ids";
import type { AccountConnections, MailMode, SentEmail } from "./types";

export interface MailConfig {
  resendApiKey?: string;
  smtpHost?: string;
  smtpPort?: string;
  smtpUser?: string;
  smtpPass?: string;
  smtpFrom?: string;
  socialWebhookUrl?: string;
  adsWebhookUrl?: string;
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
    socialWebhookUrl: saved?.socialWebhookUrl || process.env.SOCIAL_WEBHOOK_URL,
    adsWebhookUrl: saved?.adsWebhookUrl || process.env.ADS_WEBHOOK_URL,
  };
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
    social: Boolean(c?.socialWebhookUrl || process.env.SOCIAL_WEBHOOK_URL),
    ads: Boolean(c?.adsWebhookUrl || process.env.ADS_WEBHOOK_URL),
    smtpHost: c?.smtpHost || process.env.SMTP_HOST || "",
    smtpPort: c?.smtpPort || process.env.SMTP_PORT || "587",
    smtpUser: c?.smtpUser || process.env.SMTP_USER || "",
    smtpFrom: c?.smtpFrom || process.env.SMTP_FROM || "",
    socialWebhookUrl: c?.socialWebhookUrl || process.env.SOCIAL_WEBHOOK_URL || "",
    adsWebhookUrl: c?.adsWebhookUrl || process.env.ADS_WEBHOOK_URL || "",
    hasSmtpPass: Boolean(c?.smtpPass || process.env.SMTP_PASS),
    hasResend: Boolean(c?.resendApiKey || process.env.RESEND_API_KEY),
  };
  return cfg;
}

async function sendViaResend(cfg: MailConfig, msg: { to: string; subject: string; text: string }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.resendApiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: cfg.smtpFrom || "Nightshift <noreply@resend.dev>",
      to: [msg.to],
      subject: msg.subject,
      text: msg.text,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

async function sendViaSmtp(cfg: MailConfig, msg: { to: string; subject: string; text: string }) {
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: Number(cfg.smtpPort ?? 587),
    secure: process.env.SMTP_SECURE === "true" || cfg.smtpPort === "465",
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
  });
  await transporter.sendMail({ from: cfg.smtpFrom || cfg.smtpUser, to: msg.to, subject: msg.subject, text: msg.text });
}

/** Delivers if Resend or SMTP is set; always records a Sent row on the company. */
export async function deliverAndRecord(
  companyId: string,
  userId: string,
  msg: { to: string; subject: string; text: string },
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
