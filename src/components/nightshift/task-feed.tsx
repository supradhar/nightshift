import { AlertCircleIcon, CheckCircle2Icon, Loader2Icon, MinusCircleIcon } from "lucide-react";
import { AGENT_BY_KEY } from "@/lib/nightshift/agents";
import type { AgentTask } from "@/lib/nightshift/types";
import { formatDate, relativeTime } from "@/lib/format";
import { AgentIcon } from "./agent-icon";
import { Markdown } from "./markdown";

function StatusIcon({ status }: { status: AgentTask["status"] }) {
  if (status === "running") return <Loader2Icon className="size-4 animate-spin text-violet-600" />;
  if (status === "done") return <CheckCircle2Icon className="size-4 text-emerald-600" />;
  if (status === "skipped") return <MinusCircleIcon className="size-4 text-muted-foreground" />;
  return <AlertCircleIcon className="size-4 text-destructive" />;
}

export function TaskFeed({ tasks, emptyText = "Nothing has run yet." }: { tasks: AgentTask[]; emptyText?: string }) {
  if (!tasks.length) return <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => (
        <li key={t.id} className="py-3">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
              <AgentIcon agent={t.agent} className="size-8" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-medium">{AGENT_BY_KEY[t.agent].name}</span>
                  <span className="text-xs text-muted-foreground">{t.title.replace(/^[^:]+:\s*/, "")}</span>
                  <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground" title={formatDate(t.startedAt)}>
                    <StatusIcon status={t.status} />
                    {relativeTime(t.startedAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {t.status === "running" ? "Working..." : t.status === "done" ? t.summary : t.error}
                </p>
                {t.actions && t.actions.length > 0 && (
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {t.actions.map((a, i) => (
                      <li key={i} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {a}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </summary>
            {t.output && (
              <div className="mt-3 ml-11 rounded-xl border border-border bg-card p-4">
                <Markdown content={t.output} />
              </div>
            )}
          </details>
        </li>
      ))}
    </ul>
  );
}
