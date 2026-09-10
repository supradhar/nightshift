import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Run, Workflow, WorkflowInput } from "./types";

interface StoreShape {
  workflows: Workflow[];
  runs: Run[];
}

const MAX_RUNS = 500;

const DATA_DIR = process.env.FLOWFORGE_DATA_DIR
  ? path.resolve(process.env.FLOWFORGE_DATA_DIR)
  : path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "flowforge.json");

// Keep the store on globalThis so the in-memory cache survives dev HMR reloads.
const g = globalThis as unknown as {
  __flowforgeStore?: StoreShape;
  __flowforgeWrite?: Promise<void>;
};

async function load(): Promise<StoreShape> {
  if (g.__flowforgeStore) return g.__flowforgeStore;
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    g.__flowforgeStore = {
      workflows: parsed.workflows ?? [],
      runs: parsed.runs ?? [],
    };
  } catch {
    g.__flowforgeStore = { workflows: [], runs: [] };
  }
  return g.__flowforgeStore;
}

async function persist(): Promise<void> {
  const data = g.__flowforgeStore;
  if (!data) return;
  // Serialize writes so concurrent runs never interleave partial files.
  const prev = g.__flowforgeWrite ?? Promise.resolve();
  const next = prev.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmp, DATA_FILE);
  });
  g.__flowforgeWrite = next.catch(() => undefined);
  await next;
}

function now() {
  return new Date().toISOString();
}

export const store = {
  async listWorkflows(): Promise<Workflow[]> {
    const db = await load();
    return [...db.workflows].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  },

  async getWorkflow(id: string): Promise<Workflow | undefined> {
    const db = await load();
    return db.workflows.find((w) => w.id === id);
  },

  async createWorkflow(input: WorkflowInput): Promise<Workflow> {
    const db = await load();
    const ts = now();
    const wf: Workflow = {
      id: randomUUID(),
      name: input.name,
      description: input.description ?? "",
      enabled: input.enabled ?? true,
      trigger: input.trigger,
      steps: input.steps,
      vars: input.vars ?? {},
      templateId: input.templateId,
      createdAt: ts,
      updatedAt: ts,
      runCount: 0,
    };
    db.workflows.push(wf);
    await persist();
    return wf;
  },

  async updateWorkflow(
    id: string,
    patch: Partial<WorkflowInput>,
  ): Promise<Workflow | undefined> {
    const db = await load();
    const wf = db.workflows.find((w) => w.id === id);
    if (!wf) return undefined;
    Object.assign(wf, patch, { updatedAt: now() });
    await persist();
    return wf;
  },

  async deleteWorkflow(id: string): Promise<boolean> {
    const db = await load();
    const before = db.workflows.length;
    db.workflows = db.workflows.filter((w) => w.id !== id);
    db.runs = db.runs.filter((r) => r.workflowId !== id);
    await persist();
    return db.workflows.length < before;
  },

  async markRan(id: string): Promise<void> {
    const db = await load();
    const wf = db.workflows.find((w) => w.id === id);
    if (!wf) return;
    wf.lastRunAt = now();
    wf.runCount += 1;
    await persist();
  },

  async listRuns(opts?: { workflowId?: string; limit?: number }): Promise<Run[]> {
    const db = await load();
    let runs = [...db.runs];
    if (opts?.workflowId) runs = runs.filter((r) => r.workflowId === opts.workflowId);
    runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return opts?.limit ? runs.slice(0, opts.limit) : runs;
  },

  async getRun(id: string): Promise<Run | undefined> {
    const db = await load();
    return db.runs.find((r) => r.id === id);
  },

  async saveRun(run: Run): Promise<void> {
    const db = await load();
    const idx = db.runs.findIndex((r) => r.id === run.id);
    if (idx >= 0) db.runs[idx] = run;
    else db.runs.push(run);
    if (db.runs.length > MAX_RUNS) {
      db.runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      db.runs = db.runs.slice(0, MAX_RUNS);
    }
    await persist();
  },

  async stats() {
    const db = await load();
    const total = db.runs.length;
    const success = db.runs.filter((r) => r.status === "success").length;
    const failed = db.runs.filter((r) => r.status === "failed").length;
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const last24h = db.runs.filter((r) => Date.parse(r.startedAt) >= since).length;
    return {
      workflows: db.workflows.length,
      enabled: db.workflows.filter((w) => w.enabled).length,
      runs: total,
      success,
      failed,
      last24h,
      successRate: total ? Math.round((success / total) * 100) : null,
    };
  },
};
