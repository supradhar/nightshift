import { newId } from "@/lib/nightshift/ids";

/**
 * Typed in-process event bus with wildcard subscriptions, error isolation,
 * and a bounded replay buffer for debugging & webhook fan-out.
 */

export interface DomainEvent<P = Record<string, unknown>> {
  id: string;
  topic: string;
  payload: P;
  emittedAt: string;
}

export type EventHandler<P = Record<string, unknown>> = (event: DomainEvent<P>) => void | Promise<void>;

interface Subscription {
  id: string;
  pattern: string;
  handler: EventHandler;
}

export function topicMatchesPattern(pattern: string, topic: string): boolean {
  if (pattern === "*" || pattern === topic) return true;
  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, -1);
    return topic.startsWith(prefix);
  }
  return false;
}

export class DomainEventBus {
  private readonly subscriptions: Subscription[] = [];
  private readonly history: DomainEvent[] = [];
  private readonly errors: Array<{ eventId: string; topic: string; error: string }> = [];

  constructor(private readonly maxHistory = 200) {}

  on<P = Record<string, unknown>>(pattern: string, handler: EventHandler<P>): () => void {
    const sub: Subscription = {
      id: newId("sub"),
      pattern,
      handler: handler as EventHandler,
    };
    this.subscriptions.push(sub);
    return () => {
      const idx = this.subscriptions.findIndex((s) => s.id === sub.id);
      if (idx >= 0) this.subscriptions.splice(idx, 1);
    };
  }

  async emit<P extends Record<string, unknown>>(topic: string, payload: P): Promise<DomainEvent<P>> {
    const event: DomainEvent<P> = {
      id: newId("evt"),
      topic,
      payload,
      emittedAt: new Date().toISOString(),
    };
    this.history.unshift(event);
    if (this.history.length > this.maxHistory) this.history.length = this.maxHistory;

    const matching = this.subscriptions.filter((s) => topicMatchesPattern(s.pattern, topic));
    for (const sub of matching) {
      try {
        await sub.handler(event);
      } catch (err) {
        this.errors.unshift({
          eventId: event.id,
          topic,
          error: err instanceof Error ? err.message : String(err),
        });
        if (this.errors.length > 100) this.errors.length = 100;
      }
    }
    return event;
  }

  recentEvents(topicPrefix?: string, limit = 50): DomainEvent[] {
    const items = topicPrefix
      ? this.history.filter((e) => e.topic.startsWith(topicPrefix))
      : this.history;
    return items.slice(0, limit);
  }

  recentErrors() {
    return [...this.errors];
  }
}

export const domainEvents = new DomainEventBus();
