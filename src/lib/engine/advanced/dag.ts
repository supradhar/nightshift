import type { Step, Workflow } from "@/lib/engine/types";

/**
 * Directed Acyclic Graph (DAG) workflow analyzer: builds dependency graphs
 * from `{{steps.<saveAs>...}}` references, detects cycles or missing bindings,
 * and computes parallel execution waves.
 */

export interface DagNode {
  index: number;
  id: string;
  label: string;
  stepType: Step["type"];
  produces?: string;
  consumes: string[];
  dependsOn: number[];
}

export interface DagDiagnostic {
  severity: "error" | "warn";
  stepIndex: number;
  message: string;
}

export interface WorkflowDagAnalysis {
  valid: boolean;
  nodes: DagNode[];
  waves: number[][];
  hasCycles: boolean;
  diagnostics: DagDiagnostic[];
  estimatedMaxParallelism: number;
}

const STEP_REF_RE = /\{\{\s*steps\.([a-zA-Z0-9_-]+)/g;
const VAR_REF_RE = /\{\{\s*vars\.([a-zA-Z0-9_-]+)/g;

function stepTextFields(step: Step): string[] {
  switch (step.type) {
    case "http":
      return [step.url, step.headers ?? "", step.body ?? ""];
    case "email":
      return [step.to, step.subject, step.body];
    case "condition":
      return [step.left, step.right ?? ""];
    case "set":
      return [step.value];
    case "log":
      return [step.message];
    case "delay":
      return [];
  }
}

export function extractStepReferences(step: Step): { steps: string[]; vars: string[] } {
  const stepRefs = new Set<string>();
  const varRefs = new Set<string>();
  for (const text of stepTextFields(step)) {
    STEP_REF_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = STEP_REF_RE.exec(text)) !== null) {
      if (m[1]) stepRefs.add(m[1]);
    }
    VAR_REF_RE.lastIndex = 0;
    while ((m = VAR_REF_RE.exec(text)) !== null) {
      if (m[1]) varRefs.add(m[1]);
    }
  }
  return { steps: [...stepRefs], vars: [...varRefs] };
}

/**
 * Analyze a FlowForge workflow as a dependency DAG and group independent steps
 * into parallel execution waves while preserving condition barriers.
 */
export function analyzeWorkflowDag(workflow: Pick<Workflow, "steps" | "vars">): WorkflowDagAnalysis {
  const diagnostics: DagDiagnostic[] = [];
  const producers = new Map<string, number>();
  const nodes: DagNode[] = [];
  let lastConditionIdx = -1;

  workflow.steps.forEach((step, idx) => {
    const refs = extractStepReferences(step);
    const produces = step.type === "http" && step.saveAs ? step.saveAs : undefined;
    if (produces) {
      if (producers.has(produces)) {
        diagnostics.push({
          severity: "warn",
          stepIndex: idx,
          message: `Duplicate saveAs "${produces}" overwrites output from step ${producers.get(produces)! + 1}.`,
        });
      }
      producers.set(produces, idx);
    }

    for (const vName of refs.vars) {
      const setsBefore = workflow.steps
        .slice(0, idx)
        .some((s) => s.type === "set" && s.key === vName);
      if (!setsBefore && !(vName in (workflow.vars ?? {}))) {
        diagnostics.push({
          severity: "warn",
          stepIndex: idx,
          message: `Variable "{{vars.${vName}}}" is not defined in workflow vars or prior set steps.`,
        });
      }
    }

    const deps = new Set<number>();
    if (lastConditionIdx >= 0) {
      deps.add(lastConditionIdx);
    }

    for (const ref of refs.steps) {
      const producerIdx = producers.get(ref);
      if (producerIdx === undefined || producerIdx >= idx) {
        diagnostics.push({
          severity: "error",
          stepIndex: idx,
          message: `Step references "{{steps.${ref}}}" before it is produced by an earlier HTTP step.`,
        });
      } else {
        deps.add(producerIdx);
      }
    }

    if (step.type === "condition" || step.type === "delay") {
      // Conditions and delays act as sequential barriers on prior steps.
      if (idx > 0) deps.add(idx - 1);
      if (step.type === "condition") lastConditionIdx = idx;
    }

    nodes.push({
      index: idx,
      id: `step_${idx + 1}`,
      label: step.name || `${step.type} #${idx + 1}`,
      stepType: step.type,
      produces,
      consumes: refs.steps,
      dependsOn: [...deps].sort((a, b) => a - b),
    });
  });

  // Compute topological waves via Kahn's algorithm.
  const inDegree = nodes.map((n) => n.dependsOn.length);
  const dependents = nodes.map(() => [] as number[]);
  for (const n of nodes) {
    for (const dep of n.dependsOn) {
      dependents[dep]!.push(n.index);
    }
  }

  const waves: number[][] = [];
  let ready = nodes.filter((_, idx) => inDegree[idx] === 0).map((n) => n.index);
  let visited = 0;

  while (ready.length) {
    waves.push(ready);
    const nextReady: number[] = [];
    for (const idx of ready) {
      visited++;
      for (const child of dependents[idx]!) {
        inDegree[child]!--;
        if (inDegree[child] === 0) nextReady.push(child);
      }
    }
    ready = nextReady;
  }

  const hasCycles = visited < nodes.length;
  const hasErrors = hasCycles || diagnostics.some((d) => d.severity === "error");
  const estimatedMaxParallelism = waves.reduce((max, w) => Math.max(max, w.length), 0);

  return {
    valid: !hasErrors,
    nodes,
    waves,
    hasCycles,
    diagnostics,
    estimatedMaxParallelism,
  };
}
