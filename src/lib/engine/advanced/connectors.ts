import { signWebhookPayload, verifyWebhookSignature } from "@/lib/platform/crypto";
import { safeFetch } from "@/lib/platform/http";

/**
 * Built-in outbound connectors and payload builders for Slack, Discord,
 * Telegram, Resend, GitHub, Notion, Stripe, and signed generic webhooks.
 */

export type ConnectorKind =
  | "slack"
  | "discord"
  | "telegram"
  | "resend"
  | "github_issue"
  | "notion_page"
  | "generic_webhook";

export interface ConnectorDispatchRequest {
  kind: ConnectorKind;
  targetUrl: string;
  authToken?: string;
  signingSecret?: string;
  title: string;
  message: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface ConnectorBuiltPayload {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export function buildSlackPayload(req: ConnectorDispatchRequest): ConnectorBuiltPayload {
  const fields = Object.entries(req.metadata ?? {}).slice(0, 10).map(([k, v]) => ({
    type: "mrkdwn",
    text: `*${k}:* ${String(v)}`,
  }));

  const blocks: unknown[] = [
    { type: "header", text: { type: "plain_text", text: req.title.slice(0, 150) } },
    { type: "section", text: { type: "mrkdwn", text: req.message.slice(0, 2900) } },
  ];
  if (fields.length) {
    blocks.push({ type: "section", fields });
  }

  return {
    url: req.targetUrl,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: `${req.title}: ${req.message}`, blocks }),
  };
}

export function buildDiscordPayload(req: ConnectorDispatchRequest): ConnectorBuiltPayload {
  const fields = Object.entries(req.metadata ?? {}).slice(0, 12).map(([name, value]) => ({
    name: name.slice(0, 256),
    value: String(value).slice(0, 1024),
    inline: true,
  }));

  return {
    url: req.targetUrl,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [
        {
          title: req.title.slice(0, 256),
          description: req.message.slice(0, 4096),
          color: 0x6366f1,
          fields,
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  };
}

export function buildTelegramPayload(req: ConnectorDispatchRequest, chatId: string): ConnectorBuiltPayload {
  const metaLines = Object.entries(req.metadata ?? {})
    .map(([k, v]) => `• ${k}: ${String(v)}`)
    .join("\n");
  const text = [req.title, "", req.message, metaLines ? `\n${metaLines}` : ""].filter(Boolean).join("\n");

  return {
    url: req.targetUrl,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: text.slice(0, 4096),
      disable_web_page_preview: true,
    }),
  };
}

export function buildGitHubIssuePayload(req: ConnectorDispatchRequest): ConnectorBuiltPayload {
  const metaTable = Object.entries(req.metadata ?? {})
    .map(([k, v]) => `| ${k} | ${String(v)} |`)
    .join("\n");
  const body = metaTable
    ? `${req.message}\n\n| Key | Value |\n| --- | --- |\n${metaTable}`
    : req.message;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (req.authToken) headers.Authorization = `Bearer ${req.authToken}`;

  return {
    url: req.targetUrl,
    headers,
    body: JSON.stringify({ title: req.title.slice(0, 256), body }),
  };
}

export function buildNotionPagePayload(req: ConnectorDispatchRequest, databaseId: string): ConnectorBuiltPayload {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Notion-Version": "2022-06-28",
  };
  if (req.authToken) headers.Authorization = `Bearer ${req.authToken}`;

  return {
    url: req.targetUrl || "https://api.notion.com/v1/pages",
    headers,
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties: {
        Name: { title: [{ text: { content: req.title.slice(0, 200) } }] },
      },
      children: [
        {
          object: "block",
          type: "paragraph",
          paragraph: {
            rich_text: [{ type: "text", text: { content: req.message.slice(0, 1900) } }],
          },
        },
      ],
    }),
  };
}

export function buildGenericWebhookPayload(req: ConnectorDispatchRequest): ConnectorBuiltPayload {
  const body = JSON.stringify({
    title: req.title,
    message: req.message,
    metadata: req.metadata ?? {},
    ts: new Date().toISOString(),
  });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (req.authToken) headers.Authorization = `Bearer ${req.authToken}`;
  if (req.signingSecret) {
    headers["X-FlowForge-Signature"] = signWebhookPayload(body, req.signingSecret);
  }
  return { url: req.targetUrl, headers, body };
}

export function buildConnectorPayload(req: ConnectorDispatchRequest): ConnectorBuiltPayload {
  switch (req.kind) {
    case "slack":
      return buildSlackPayload(req);
    case "discord":
      return buildDiscordPayload(req);
    case "telegram":
      return buildTelegramPayload(req, String(req.metadata?.chatId ?? ""));
    case "github_issue":
      return buildGitHubIssuePayload(req);
    case "notion_page":
      return buildNotionPagePayload(req, String(req.metadata?.databaseId ?? ""));
    case "resend":
      return {
        url: req.targetUrl || "https://api.resend.com/emails",
        headers: {
          "Content-Type": "application/json",
          ...(req.authToken ? { Authorization: `Bearer ${req.authToken}` } : {}),
        },
        body: JSON.stringify({
          from: String(req.metadata?.from ?? "alerts@nightshift.local"),
          to: [String(req.metadata?.to ?? "")],
          subject: req.title,
          text: req.message,
        }),
      };
    case "generic_webhook":
      return buildGenericWebhookPayload(req);
  }
}

export async function dispatchConnector(req: ConnectorDispatchRequest) {
  const built = buildConnectorPayload(req);
  return safeFetch(built.url, {
    method: "POST",
    headers: built.headers,
    body: built.body,
    timeoutMs: 10_000,
    retries: 1,
  });
}

export { verifyWebhookSignature };
