"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, MoonStarIcon, PlayIcon, SunsetIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { runAgentNow, runCycleNow, writeEveningSummaryNow, type RunState } from "@/lib/nightshift/actions";
import type { AgentKey } from "@/lib/nightshift/types";

function useRunFeedback(state: RunState, startedMessage: string) {
  const last = useRef<RunState>(state);
  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.error) toast.error(state.error);
    else if (state.started) toast.success(startedMessage);
  }, [state, startedMessage]);
}

export function RunCycleButton({ companyId, disabled, size = "default" }: { companyId: string; disabled?: boolean; size?: "sm" | "default" | "lg" }) {
  const [state, action, pending] = useActionState(runCycleNow, {});
  useRunFeedback(state, "Nightly cycle started. Agents report in as they finish.");
  return (
    <form action={action}>
      <input type="hidden" name="id" value={companyId} />
      <Button type="submit" size={size} disabled={pending || disabled}>
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <MoonStarIcon data-icon="inline-start" />}
        {disabled ? "Cycle running" : "Run nightly cycle now"}
      </Button>
    </form>
  );
}

export function RunAgentButton({ companyId, agent, disabled, label = "Run now" }: { companyId: string; agent: AgentKey; disabled?: boolean; label?: string }) {
  const [state, action, pending] = useActionState(runAgentNow, {});
  useRunFeedback(state, "Agent started. This uses one credit.");
  return (
    <form action={action}>
      <input type="hidden" name="id" value={companyId} />
      <input type="hidden" name="agent" value={agent} />
      <Button type="submit" size="sm" variant="outline" disabled={pending || disabled}>
        {pending || disabled ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <PlayIcon data-icon="inline-start" />}
        {disabled ? "Running" : label}
      </Button>
    </form>
  );
}

export function EveningSummaryButton({ companyId, disabled }: { companyId: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(writeEveningSummaryNow, {});
  useRunFeedback(state, "The CEO is writing today's summary.");
  return (
    <form action={action}>
      <input type="hidden" name="id" value={companyId} />
      <Button type="submit" size="sm" variant="outline" disabled={pending || disabled}>
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <SunsetIcon data-icon="inline-start" />}
        Write evening summary
      </Button>
    </form>
  );
}

/** Re-fetches server data while agents are running so the feed updates without a manual reload. */
export function LiveRefresh({ active, intervalMs = 4000 }: { active: boolean; intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs, router]);
  return null;
}
