"use client";

import type { DiffSummary } from "@/lib/platform/diff";
import { Badge } from "@/components/ui/badge";

export function DocDiffViewer({
  diff,
  titleA,
  titleB,
}: {
  diff: DiffSummary;
  titleA: string;
  titleB: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono text-muted-foreground">
          {titleA} → {titleB}
        </span>
        <div className="flex gap-2">
          <Badge variant="default">+{diff.added} added</Badge>
          <Badge variant="destructive">-{diff.removed} removed</Badge>
          <Badge variant="outline">{diff.unchanged} unchanged</Badge>
        </div>
      </div>
      <div className="max-h-96 overflow-auto rounded-xl border border-border bg-muted/20 font-mono text-xs">
        {diff.lines.map((row, idx) => (
          <div
            key={idx}
            className={
              row.kind === "added"
                ? "bg-emerald-500/10 px-3 py-0.5 text-emerald-700 dark:text-emerald-300"
                : row.kind === "removed"
                  ? "bg-rose-500/10 px-3 py-0.5 text-rose-700 dark:text-rose-300"
                  : "px-3 py-0.5 text-muted-foreground"
            }
          >
            <span className="mr-3 inline-block w-8 select-none text-right opacity-50">
              {row.oldLineNo ?? ""}
            </span>
            <span className="mr-3 inline-block w-8 select-none text-right opacity-50">
              {row.newLineNo ?? ""}
            </span>
            <span className="mr-2 select-none">
              {row.kind === "added" ? "+" : row.kind === "removed" ? "-" : " "}
            </span>
            <span>{row.line || " "}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
