"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, PlayIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Run, Workflow } from "@/lib/engine/types";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export function EnabledSwitch({ workflow }: { workflow: Workflow }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(workflow.enabled);
  const [pending, start] = useTransition();

  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={enabled}
        disabled={pending}
        aria-label={enabled ? "Pause workflow" : "Enable workflow"}
        onCheckedChange={(next) => {
          setEnabled(next);
          start(async () => {
            try {
              await api(`/api/workflows/${workflow.id}`, {
                method: "PATCH",
                body: JSON.stringify({ enabled: next }),
              });
              toast.success(next ? "Workflow enabled" : "Workflow paused");
              router.refresh();
            } catch (err) {
              setEnabled(!next);
              toast.error(err instanceof Error ? err.message : "Could not update");
            }
          });
        }}
      />
      <span className="text-xs text-muted-foreground">{enabled ? "Active" : "Paused"}</span>
    </div>
  );
}

export function RunNowButton({
  workflow,
  payload,
  size = "sm",
  variant = "default",
  onRun,
}: {
  workflow: Pick<Workflow, "id" | "name">;
  payload?: Record<string, unknown>;
  size?: "sm" | "default";
  variant?: "default" | "outline" | "secondary";
  onRun?: (run: Run) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <Button
      size={size}
      variant={variant}
      disabled={pending}
      onClick={() =>
        start(async () => {
          try {
            const run = await api<Run>(`/api/workflows/${workflow.id}/run`, {
              method: "POST",
              body: payload ? JSON.stringify(payload) : undefined,
            });
            if (run.status === "success") toast.success(`"${workflow.name}" ran successfully`);
            else if (run.status === "stopped") toast.info("Run stopped: a condition did not pass");
            else toast.error(run.error ?? "Run failed");
            onRun?.(run);
            router.refresh();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not run workflow");
          }
        })
      }
    >
      {pending ? (
        <Loader2Icon data-icon="inline-start" className="animate-spin" />
      ) : (
        <PlayIcon data-icon="inline-start" />
      )}
      {pending ? "Running…" : "Run now"}
    </Button>
  );
}

export function DeleteWorkflowButton({ workflow }: { workflow: Pick<Workflow, "id" | "name"> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Trash2Icon data-icon="inline-start" />
        Delete
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{workflow.name}”?</DialogTitle>
            <DialogDescription>
              This removes the workflow, its schedule and its run history. Any webhook URL pointing at
              it will stop working.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  try {
                    await api(`/api/workflows/${workflow.id}`, { method: "DELETE" });
                    toast.success("Workflow deleted");
                    setOpen(false);
                    router.push("/workflows");
                    router.refresh();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not delete");
                  }
                })
              }
            >
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
