import type { AccountConnections, Company } from "@/lib/nightshift/types";
import { dispatchConnector, type ConnectorKind } from "@/lib/engine/advanced/connectors";

/**
 * Multi-channel notification dispatcher bridging Nightshift lifecycle events
 * to founder-configured Discord, Telegram, and generic webhook endpoints.
 */

export interface ChannelDispatchOutcome {
  channel: ConnectorKind;
  ok: boolean;
  status?: number;
  error?: string;
}

export async function dispatchCompanyAlert(
  company: Pick<Company, "name" | "slug">,
  connections: AccountConnections | undefined,
  alert: { title: string; message: string; metadata?: Record<string, string | number | boolean> },
): Promise<ChannelDispatchOutcome[]> {
  if (!connections) return [];
  const outcomes: ChannelDispatchOutcome[] = [];

  if (connections.discordWebhookUrl) {
    try {
      const res = await dispatchConnector({
        kind: "discord",
        targetUrl: connections.discordWebhookUrl,
        title: `[${company.name}] ${alert.title}`,
        message: alert.message,
        metadata: alert.metadata,
      });
      outcomes.push({ channel: "discord", ok: res.ok, status: res.status });
    } catch (err) {
      outcomes.push({ channel: "discord", ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }

  if (connections.telegramBotToken && connections.telegramChatId) {
    try {
      const res = await dispatchConnector({
        kind: "telegram",
        targetUrl: `https://api.telegram.org/bot${connections.telegramBotToken}/sendMessage`,
        title: `[${company.name}] ${alert.title}`,
        message: alert.message,
        metadata: { ...(alert.metadata ?? {}), chatId: connections.telegramChatId },
      });
      outcomes.push({ channel: "telegram", ok: res.ok, status: res.status });
    } catch (err) {
      outcomes.push({ channel: "telegram", ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }

  if (connections.socialWebhookUrl) {
    try {
      const res = await dispatchConnector({
        kind: "generic_webhook",
        targetUrl: connections.socialWebhookUrl,
        title: alert.title,
        message: alert.message,
        metadata: { ...(alert.metadata ?? {}), companySlug: company.slug },
      });
      outcomes.push({ channel: "generic_webhook", ok: res.ok, status: res.status });
    } catch (err) {
      outcomes.push({
        channel: "generic_webhook",
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return outcomes;
}
