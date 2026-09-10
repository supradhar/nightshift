import nodemailer, { type Transporter } from "nodemailer";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export function emailMode(): "smtp" | "mock" {
  return process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? "smtp"
    : "mock";
}

let transporter: Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

/**
 * Sends through SMTP when configured; otherwise records a mock delivery so
 * workflows can be built and tested with zero external accounts.
 */
export async function sendEmail(
  msg: EmailMessage,
): Promise<{ mode: "smtp" | "mock"; id?: string }> {
  if (emailMode() === "mock") {
    return { mode: "mock" };
  }
  const info = await getTransporter().sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: msg.to,
    subject: msg.subject,
    text: msg.text,
  });
  return { mode: "smtp", id: info.messageId };
}
