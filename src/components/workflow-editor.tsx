"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  Loader2Icon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SimpleSelect } from "@/components/simple-select";
import { RunNowButton } from "@/components/workflow-actions";
import { CRON_PRESETS, STEP_META } from "@/lib/format";
import { copyText } from "@/lib/clipboard";
import type { Run, Step, Trigger, Workflow, WorkflowInput } from "@/lib/engine/types";
import type { WorkflowTemplate } from "@/lib/engine/templates";

type Draft = Omit<WorkflowInput, "vars"> & { vars: { key: string; value: string }[] };

function toDraft(source?: Workflow | WorkflowTemplate): Draft {
  if (!source) {
    return {
      name: "",
      description: "",
      enabled: true,
      trigger: { type: "manual" },
      steps: [{ type: "log", message: "Hello from {{workflow.name}} at {{now}}" }],
      vars: [],
    };
  }
  return {
    name: source.name,
    description: source.description,
    enabled: "enabled" in source ? source.enabled : true,
    trigger: structuredClone(source.trigger),
    steps: structuredClone(source.steps),
    vars: Object.entries(source.vars ?? {}).map(([key, value]) => ({ key, value })),
    templateId: "templateId" in source ? source.templateId : source.id,
  };
}

function defaultStep(type: Step["type"]): Step {
  switch (type) {
    case "email":
      return { type, to: "{{payload.email}}", subject: "", body: "" };
    case "http":
      return { type, method: "POST", url: "https://", body: "", saveAs: "" };
    case "condition":
      return { type, left: "{{payload.email}}", operator: "is_not_empty", right: "" };
    case "set":
      return { type, key: "", value: "" };
    case "delay":
      return { type, seconds: 5 };
    case "log":
      return { type, message: "" };
  }
}

const OPERATORS = [
  { value: "equals", label: "equals" },
  { value: "not_equals", label: "does not equal" },
  { value: "contains", label: "contains" },
  { value: "greater_than", label: "is greater than" },
  { value: "less_than", label: "is less than" },
  { value: "is_empty", label: "is empty" },
  { value: "is_not_empty", label: "is not empty" },
];

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => ({ value: m, label: m }));

const STEP_OPTIONS = (Object.keys(STEP_META) as Step["type"][]).map((t) => ({
  value: t,
  ...STEP_META[t],
}));

export function WorkflowEditor({
  workflow,
  template,
  webhookBase,
}: {
  workflow?: Workflow;
  template?: WorkflowTemplate;
  webhookBase: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(workflow ?? template));
  const [cronPreset, setCronPreset] = useState(() =>
    draft.trigger.type === "schedule" &&
    CRON_PRESETS.some((p) => p.value === (draft.trigger as { cron: string }).cron)
      ? (draft.trigger as { cron: string }).cron
      : "custom",
  );
  const [testPayload, setTestPayload] = useState(() =>
    JSON.stringify(template?.samplePayload ?? {}, null, 2),
  );
  const [copied, setCopied] = useState(false);
  const [saving, startSave] = useTransition();
  const [lastRun, setLastRun] = useState<Run | null>(null);

  const isEdit = Boolean(workflow);
  const webhookUrl = workflow ? `${webhookBase}/api/hooks/${workflow.id}` : null;

  const parsedPayload = useMemo(() => {
    try {
      const v = JSON.parse(testPayload || "{}");
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }, [testPayload]);

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const updateStep = (i: number, patch: Partial<Step>) =>
    setDraft((d) => ({
      ...d,
      steps: d.steps.map((s, idx) => (idx === i ? ({ ...s, ...patch } as Step) : s)),
    }));

  const moveStep = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const steps = [...d.steps];
      const j = i + dir;
      if (j < 0 || j >= steps.length) return d;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      return { ...d, steps };
    });

  const removeStep = (i: number) =>
    setDraft((d) => ({ ...d, steps: d.steps.filter((_, idx) => idx !== i) }));

  const setTrigger = (type: Trigger["type"]) => {
    if (type === "schedule") {
      update({ trigger: { type, cron: "0 9 * * 1-5" } });
      setCronPreset("0 9 * * 1-5");
    } else {
      update({ trigger: { type } });
    }
  };

  const save = () =>
    startSave(async () => {
      const body: WorkflowInput = {
        ...draft,
        vars: Object.fromEntries(draft.vars.filter((v) => v.key.trim()).map((v) => [v.key.trim(), v.value])),
      };
      try {
        const res = await fetch(isEdit ? `/api/workflows/${workflow!.id}` : "/api/workflows", {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as Workflow & { error?: string };
        if (!res.ok) throw new Error(data.error ?? "Could not save");
        toast.success(isEdit ? "Workflow saved" : "Workflow created");
        if (isEdit) router.refresh();
        else router.push(`/workflows/${data.id}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not save workflow");
      }
    });

  const copyWebhook = async () => {
    if (!webhookUrl) return;
    if (await copyText(webhookUrl)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } else {
      toast.error("Could not access the clipboard — select the URL and copy it manually.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Basics</CardTitle>
            <CardDescription>Give the workflow a name your client would recognise on an invoice.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="wf-name">Name</Label>
              <Input
                id="wf-name"
                value={draft.name}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="Instant lead follow-up — Northside Plumbing"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="wf-desc">Description</Label>
              <Textarea
                id="wf-desc"
                value={draft.description}
                onChange={(e) => update({ description: e.target.value })}
                placeholder="What this does and who it is for"
                rows={2}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="wf-enabled"
                checked={draft.enabled ?? true}
                onCheckedChange={(v) => update({ enabled: v })}
              />
              <Label htmlFor="wf-enabled">Enabled</Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Trigger</CardTitle>
            <CardDescription>What starts a run.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5 sm:max-w-xs">
              <Label>Type</Label>
              <SimpleSelect
                ariaLabel="Trigger type"
                className="w-full"
                value={draft.trigger.type}
                onChange={(v) => setTrigger(v as Trigger["type"])}
                options={[
                  { value: "webhook", label: "Webhook — when another app posts data" },
                  { value: "schedule", label: "Schedule — on a cron timer" },
                  { value: "manual", label: "Manual — only when you press Run" },
                ]}
              />
            </div>

            {draft.trigger.type === "schedule" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>Frequency</Label>
                  <SimpleSelect
                    ariaLabel="Schedule preset"
                    className="w-full"
                    value={cronPreset}
                    onChange={(v) => {
                      setCronPreset(v);
                      if (v !== "custom") update({ trigger: { ...draft.trigger, type: "schedule", cron: v } });
                    }}
                    options={[...CRON_PRESETS, { value: "custom", label: "Custom cron expression" }]}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="wf-cron">Cron expression</Label>
                  <Input
                    id="wf-cron"
                    className="font-mono"
                    value={draft.trigger.cron}
                    disabled={cronPreset !== "custom"}
                    onChange={(e) =>
                      update({ trigger: { ...draft.trigger, type: "schedule", cron: e.target.value } })
                    }
                    placeholder="*/15 * * * *"
                  />
                </div>
              </div>
            )}

            {draft.trigger.type === "webhook" && (
              <div className="grid gap-1.5">
                <Label>Webhook URL</Label>
                {webhookUrl ? (
                  <div className="flex gap-2">
                    <Input readOnly value={webhookUrl} className="font-mono text-xs" />
                    <Button variant="outline" size="icon" onClick={copyWebhook} aria-label="Copy webhook URL">
                      {copied ? <CheckIcon /> : <CopyIcon />}
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Save the workflow to get its webhook URL.
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  POST JSON or a form to this URL. Fields are available to steps as{" "}
                  <code className="rounded bg-muted px-1">{"{{payload.field}}"}</code>.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Steps</CardTitle>
            <CardDescription>
              Run top to bottom. A failing condition stops the run; a failing step marks it failed.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {draft.steps.length === 0 && (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No steps yet. Add one below.
              </p>
            )}
            {draft.steps.map((step, i) => (
              <StepCard
                key={i}
                index={i}
                step={step}
                total={draft.steps.length}
                onChange={(patch) => updateStep(i, patch)}
                onMove={(dir) => moveStep(i, dir)}
                onRemove={() => removeStep(i)}
              />
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" className="w-full sm:w-auto" />}
              >
                <PlusIcon data-icon="inline-start" />
                Add step
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                {STEP_OPTIONS.map((o) => (
                  <DropdownMenuItem
                    key={o.value}
                    onClick={() => setDraft((d) => ({ ...d, steps: [...d.steps, defaultStep(o.value)] }))}
                  >
                    <div>
                      <div className="font-medium">{o.label}</div>
                      <div className="text-xs text-muted-foreground">{o.hint}</div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Variables</CardTitle>
            <CardDescription>
              Per-client settings such as business name or links. Use them as{" "}
              <code className="rounded bg-muted px-1">{"{{vars.name}}"}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {draft.vars.map((v, i) => (
              <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                <Input
                  value={v.key}
                  aria-label="Variable name"
                  placeholder="business_name"
                  className="font-mono text-xs"
                  onChange={(e) =>
                    update({ vars: draft.vars.map((x, idx) => (idx === i ? { ...x, key: e.target.value } : x)) })
                  }
                />
                <Input
                  value={v.value}
                  aria-label="Variable value"
                  placeholder="Value"
                  onChange={(e) =>
                    update({ vars: draft.vars.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x)) })
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove variable"
                  onClick={() => update({ vars: draft.vars.filter((_, idx) => idx !== i) })}
                >
                  <Trash2Icon />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => update({ vars: [...draft.vars, { key: "", value: "" }] })}
            >
              <PlusIcon data-icon="inline-start" />
              Add variable
            </Button>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle>{isEdit ? "Save changes" : "Create workflow"}</CardTitle>
            <CardDescription>
              {draft.trigger.type === "schedule"
                ? "Schedules start the moment you save."
                : draft.trigger.type === "webhook"
                  ? "You get a webhook URL after saving."
                  : "Run it manually from this page."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Button onClick={save} disabled={saving || !draft.name.trim() || draft.steps.length === 0}>
              {saving ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {saving ? "Saving…" : isEdit ? "Save" : "Create workflow"}
            </Button>
          </CardContent>
        </Card>

        {workflow && (
          <Card>
            <CardHeader>
              <CardTitle>Test run</CardTitle>
              <CardDescription>
                Runs the saved version with this JSON as <code className="rounded bg-muted px-1">payload</code>.
                Unsaved edits are not included.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Textarea
                value={testPayload}
                onChange={(e) => setTestPayload(e.target.value)}
                rows={8}
                className="font-mono text-xs"
                aria-label="Test payload JSON"
                aria-invalid={parsedPayload === null}
              />
              {parsedPayload === null && (
                <p className="text-xs text-destructive">Payload must be a JSON object.</p>
              )}
              <RunNowButton
                workflow={workflow}
                payload={parsedPayload ?? undefined}
                size="default"
                onRun={setLastRun}
              />
              {lastRun && (
                <p className="text-xs text-muted-foreground">
                  Last test: {lastRun.status} in {lastRun.durationMs}ms — see the run log below.
                </p>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Template cheatsheet</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1.5 font-mono text-xs text-muted-foreground">
            <div>{"{{payload.email}}"} — data sent to the webhook</div>
            <div>{"{{vars.business_name}}"} — variables above</div>
            <div>{"{{steps.site.status}}"} — saved HTTP results</div>
            <div>{"{{now}}"} / {"{{today}}"} — timestamps</div>
            <div>{"{{workflow.name}}"} / {"{{run.id}}"}</div>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function StepCard({
  index,
  step,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  index: number;
  step: Step;
  total: number;
  onChange: (patch: Partial<Step>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const meta = STEP_META[step.type];
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <span className="flex size-6 items-center justify-center rounded-md bg-muted font-mono text-xs">
          {index + 1}
        </span>
        <span className="text-sm font-medium">{meta.label}</span>
        <Input
          value={step.name ?? ""}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="Optional label"
          className="ml-auto h-7 max-w-44 text-xs"
          aria-label="Step label"
        />
        <Button variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up">
          <ArrowUpIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          aria-label="Move down"
        >
          <ArrowDownIcon />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label="Remove step">
          <Trash2Icon />
        </Button>
      </div>
      <div className="grid gap-3 p-3">
        {step.type === "email" && (
          <>
            <Field label="To">
              <Input value={step.to} onChange={(e) => onChange({ to: e.target.value })} placeholder="{{payload.email}}" />
            </Field>
            <Field label="Subject">
              <Input value={step.subject} onChange={(e) => onChange({ subject: e.target.value })} />
            </Field>
            <Field label="Body">
              <Textarea rows={5} value={step.body} onChange={(e) => onChange({ body: e.target.value })} />
            </Field>
          </>
        )}
        {step.type === "http" && (
          <>
            <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
              <Field label="Method">
                <SimpleSelect
                  ariaLabel="HTTP method"
                  className="w-full"
                  value={step.method}
                  onChange={(v) => onChange({ method: v as typeof step.method })}
                  options={METHODS}
                />
              </Field>
              <Field label="URL">
                <Input value={step.url} onChange={(e) => onChange({ url: e.target.value })} className="font-mono text-xs" />
              </Field>
            </div>
            <Field label="Headers (JSON or Key: Value lines)">
              <Textarea
                rows={2}
                value={step.headers ?? ""}
                onChange={(e) => onChange({ headers: e.target.value })}
                className="font-mono text-xs"
                placeholder='{"Authorization": "Bearer {{vars.api_key}}"}'
              />
            </Field>
            {step.method !== "GET" && (
              <Field label="Body">
                <Textarea
                  rows={4}
                  value={step.body ?? ""}
                  onChange={(e) => onChange({ body: e.target.value })}
                  className="font-mono text-xs"
                  placeholder='{"text": "New lead: {{payload.name}}"}'
                />
              </Field>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Save response as (steps.<name>)">
                <Input
                  value={step.saveAs ?? ""}
                  onChange={(e) => onChange({ saveAs: e.target.value })}
                  placeholder="site"
                  className="font-mono text-xs"
                />
              </Field>
              <div className="flex items-end gap-2 pb-1">
                <Switch
                  id={`coe-${index}`}
                  checked={Boolean(step.continueOnError)}
                  onCheckedChange={(v) => onChange({ continueOnError: v })}
                />
                <Label htmlFor={`coe-${index}`} className="text-xs">
                  Continue on error
                </Label>
              </div>
            </div>
          </>
        )}
        {step.type === "condition" && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Value">
              <Input value={step.left} onChange={(e) => onChange({ left: e.target.value })} className="font-mono text-xs" />
            </Field>
            <Field label="Check">
              <SimpleSelect
                ariaLabel="Operator"
                className="w-full"
                value={step.operator}
                onChange={(v) => onChange({ operator: v as typeof step.operator })}
                options={OPERATORS}
              />
            </Field>
            {!["is_empty", "is_not_empty"].includes(step.operator) && (
              <Field label="Compare to">
                <Input value={step.right ?? ""} onChange={(e) => onChange({ right: e.target.value })} className="font-mono text-xs" />
              </Field>
            )}
          </div>
        )}
        {step.type === "set" && (
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <Field label="Variable name">
              <Input value={step.key} onChange={(e) => onChange({ key: e.target.value })} className="font-mono text-xs" />
            </Field>
            <Field label="Value">
              <Input value={step.value} onChange={(e) => onChange({ value: e.target.value })} />
            </Field>
          </div>
        )}
        {step.type === "delay" && (
          <Field label="Seconds (max 300)">
            <Input
              type="number"
              min={0}
              max={300}
              value={step.seconds}
              onChange={(e) => onChange({ seconds: Number(e.target.value) })}
              className="max-w-32"
            />
          </Field>
        )}
        {step.type === "log" && (
          <Field label="Message">
            <Input value={step.message} onChange={(e) => onChange({ message: e.target.value })} />
          </Field>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
