/**
 * LCS-based line-by-line diff engine and unified diff formatter for comparing
 * Nightshift agent document revisions or workflow exports.
 */

export interface DiffHunkLine {
  kind: "context" | "added" | "removed";
  line: string;
  oldLineNo: number | null;
  newLineNo: number | null;
}

export interface DiffSummary {
  added: number;
  removed: number;
  unchanged: number;
  lines: DiffHunkLine[];
}

export function computeLineDiff(beforeText: string, afterText: string): DiffSummary {
  const a = beforeText.replace(/\r\n/g, "\n").split("\n");
  const b = afterText.replace(/\r\n/g, "\n").split("\n");
  const m = a.length;
  const n = b.length;

  // Build LCS DP table backwards for clean forward reconstruction.
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i]![j] = dp[i + 1]![j + 1]! + 1;
      else dp[i]![j] = Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }

  const lines: DiffHunkLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({ kind: "context", line: a[i]!, oldLineNo: i + 1, newLineNo: j + 1 });
      unchanged++;
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      lines.push({ kind: "removed", line: a[i]!, oldLineNo: i + 1, newLineNo: null });
      removed++;
      i++;
    } else {
      lines.push({ kind: "added", line: b[j]!, oldLineNo: null, newLineNo: j + 1 });
      added++;
      j++;
    }
  }

  while (i < m) {
    lines.push({ kind: "removed", line: a[i]!, oldLineNo: i + 1, newLineNo: null });
    removed++;
    i++;
  }
  while (j < n) {
    lines.push({ kind: "added", line: b[j]!, oldLineNo: null, newLineNo: j + 1 });
    added++;
    j++;
  }

  return { added, removed, unchanged, lines };
}

export function formatUnifiedDiff(
  beforeText: string,
  afterText: string,
  labelA = "a/document.md",
  labelB = "b/document.md",
): string {
  const diff = computeLineDiff(beforeText, afterText);
  const out = [`--- ${labelA}`, `+++ ${labelB}`];
  for (const row of diff.lines) {
    const prefix = row.kind === "added" ? "+" : row.kind === "removed" ? "-" : " ";
    out.push(`${prefix}${row.line}`);
  }
  return out.join("\n");
}
