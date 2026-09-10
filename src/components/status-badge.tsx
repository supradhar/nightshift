import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RunStatus } from "@/lib/engine/types";

const styles: Record<RunStatus, string> = {
  success: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  failed: "bg-red-500/10 text-red-700 dark:text-red-400",
  stopped: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  running: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

const labels: Record<RunStatus, string> = {
  success: "Success",
  failed: "Failed",
  stopped: "Stopped by condition",
  running: "Running",
};

export function StatusBadge({ status, className }: { status: RunStatus; className?: string }) {
  return (
    <Badge variant="secondary" className={cn(styles[status], className)}>
      {labels[status]}
    </Badge>
  );
}
