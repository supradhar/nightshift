/**
 * Generic typed Finite State Machine (FSM) with guard predicates, transition history,
 * and Mermaid diagram export, plus concrete Order & Company lifecycle machines.
 */

export interface TransitionDef<S extends string, E extends string, Ctx> {
  from: S | S[];
  event: E;
  to: S;
  guard?: (ctx: Ctx) => boolean;
  description?: string;
}

export interface TransitionRecord<S extends string, E extends string> {
  from: S;
  to: S;
  event: E;
  at: string;
}

export class StateMachine<S extends string, E extends string, Ctx = Record<string, unknown>> {
  private currentState: S;
  private readonly history: TransitionRecord<S, E>[] = [];

  constructor(
    initialState: S,
    private readonly transitions: Array<TransitionDef<S, E, Ctx>>,
  ) {
    this.currentState = initialState;
  }

  state(): S {
    return this.currentState;
  }

  getHistory(): ReadonlyArray<TransitionRecord<S, E>> {
    return this.history;
  }

  can(event: E, ctx: Ctx): boolean {
    return this.findTransition(event, ctx) !== undefined;
  }

  allowedEvents(ctx: Ctx): E[] {
    const allowed = new Set<E>();
    for (const t of this.transitions) {
      const fromMatch = Array.isArray(t.from) ? t.from.includes(this.currentState) : t.from === this.currentState;
      if (fromMatch && (!t.guard || t.guard(ctx))) {
        allowed.add(t.event);
      }
    }
    return [...allowed];
  }

  send(event: E, ctx: Ctx): { transitioned: boolean; state: S; reason?: string } {
    const match = this.findTransition(event, ctx);
    if (!match) {
      return {
        transitioned: false,
        state: this.currentState,
        reason: `No valid transition from "${this.currentState}" on "${event}"`,
      };
    }
    const prev = this.currentState;
    this.currentState = match.to;
    this.history.push({ from: prev, to: match.to, event, at: new Date().toISOString() });
    return { transitioned: true, state: this.currentState };
  }

  toMermaidDiagram(): string {
    const lines = ["stateDiagram-v2", `  [*] --> ${this.currentState}`];
    for (const t of this.transitions) {
      const sources = Array.isArray(t.from) ? t.from : [t.from];
      for (const s of sources) {
        lines.push(`  ${s} --> ${t.to}: ${t.event}`);
      }
    }
    return lines.join("\n");
  }

  private findTransition(event: E, ctx: Ctx): TransitionDef<S, E, Ctx> | undefined {
    return this.transitions.find((t) => {
      if (t.event !== event) return false;
      const fromMatch = Array.isArray(t.from) ? t.from.includes(this.currentState) : t.from === this.currentState;
      return fromMatch && (!t.guard || t.guard(ctx));
    });
  }
}

export type OrderState = "pending" | "paid" | "mock_paid" | "failed" | "refunded";
export type OrderEvent = "PAY" | "MOCK_PAY" | "FAIL" | "RETRY" | "REFUND";

export function createOrderStateMachine(initial: OrderState = "pending") {
  return new StateMachine<OrderState, OrderEvent, { amountCents: number }>(initial, [
    { from: "pending", event: "PAY", to: "paid", guard: (ctx) => ctx.amountCents > 0 },
    { from: "pending", event: "MOCK_PAY", to: "mock_paid" },
    { from: "pending", event: "FAIL", to: "failed" },
    { from: "failed", event: "RETRY", to: "pending" },
    { from: ["paid", "mock_paid"], event: "REFUND", to: "refunded" },
  ]);
}

export type CompanyStageState = "planning" | "building" | "shipping" | "live";
export type CompanyStageEvent = "PROVISION" | "SHIP_FIRST_FEATURE" | "PUBLISH_SITE" | "PAUSE_TO_BUILD";

export function createCompanyStageMachine(initial: CompanyStageState = "planning") {
  return new StateMachine<CompanyStageState, CompanyStageEvent, { hasSite: boolean }>(initial, [
    { from: "planning", event: "PROVISION", to: "building" },
    { from: "building", event: "SHIP_FIRST_FEATURE", to: "shipping" },
    { from: ["building", "shipping"], event: "PUBLISH_SITE", to: "live", guard: (ctx) => ctx.hasSite },
    { from: "live", event: "PAUSE_TO_BUILD", to: "building" },
  ]);
}
