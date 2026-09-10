"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import type { Run } from "@/lib/engine/types";
import { formatDate, formatDuration } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { cn } from "@/lib/utils";

export function RunList({
  runs,
  showWorkflow = true,
  emptyMessage = "No runs yet.",
}: {
  runs: Run[];
  showWorkflow?: boolean;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState<string | null>(runs[0]?.status === "failed" ? runs[0].id : null);

  if (runs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
      {runs.map((run) => {
        const expanded = open === run.id;
        return (
          <div key={run.id}>
            <button
              type="button"
              onClick={() => setOpen(expanded ? null : run.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-muted/60"
            >
              {expanded ? (
                <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={run.status} />
                  {showWorkflow && (
                    <span className="truncate font-medium">{run.workflowName}</span>
                  )}
                  <span className="text-xs text-muted-foreground capitalize">
                    via {run.triggeredBy}
                  </span>
                </div>
                {run.error && (
                  <p className="mt-1 truncate text-xs text-red-600 dark:text-red-400">{run.error}</p>
                )}
              </div>
              <div className="hidden shrink-0 text-right text-xs text-muted-foreground sm:block">
                <div>{formatDate(run.startedAt)}</div>
                <div>{formatDuration(run.durationMs)}</div>
              </div>
            </button>
            {expanded && (
              <div className="border-t border-border bg-muted/30 px-4 py-3">
                <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Started {formatDate(run.startedAt)}</span>
                  <span>Duration {formatDuration(run.durationMs)}</span>
                  {showWorkflow && (
                    <Link href={`/workflows/${run.workflowId}`} className="underline underline-offset-2">
                      Open workflow
                    </Link>
                  )}
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg bg-background p-3 font-mono text-xs leading-relaxed">
                  {run.logs.map((l, i) => (
                    <div
                      key={i}
                      className={cn(
                        l.level === "error" && "text-red-600 dark:text-red-400",
                        l.level === "warn" && "text-amber-700 dark:text-amber-400",
                      )}
                    >
                      <span className="text-muted-foreground">
                        {new Date(l.ts).toLocaleTimeString(undefined, { hour12: false })}
                      </span>{" "}
                      {l.message}
                    </div>
                  ))}
                </pre>
                {Object.keys(run.input).length > 0 && (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-muted-foreground">Input payload</summary>
                    <pre className="mt-1 overflow-auto rounded-lg bg-background p-3 font-mono">
                      {JSON.stringify(run.input, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
