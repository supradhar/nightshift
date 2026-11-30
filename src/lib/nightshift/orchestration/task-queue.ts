import { newId } from "@/lib/nightshift/ids";
import type { AgentKey } from "@/lib/nightshift/types";

/**
 * Dependency-aware priority task queue for Nightshift agent cycles,
 * supporting retries, SLA deadlines, and concurrency-capped dequeuing.
 */

export type QueuedTaskStatus = "queued" | "running" | "done" | "failed" | "dead_letter";

export interface QueuedAgentJob {
  id: string;
  companyId: string;
  agent: AgentKey;
  priority: number;
  dependsOn: string[];
  status: QueuedTaskStatus;
  attempts: number;
  maxAttempts: number;
  slaDeadlineAt?: string;
  error?: string;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}

export class AgentTaskQueue {
  private readonly jobs = new Map<string, QueuedAgentJob>();

  enqueue(input: {
    companyId: string;
    agent: AgentKey;
    priority?: number;
    dependsOn?: string[];
    maxAttempts?: number;
    slaMinutes?: number;
  }): QueuedAgentJob {
    const id = newId("job");
    const now = Date.now();
    const job: QueuedAgentJob = {
      id,
      companyId: input.companyId,
      agent: input.agent,
      priority: input.priority ?? 50,
      dependsOn: input.dependsOn ?? [],
      status: "queued",
      attempts: 0,
      maxAttempts: Math.max(1, input.maxAttempts ?? 3),
      slaDeadlineAt: input.slaMinutes ? new Date(now + input.slaMinutes * 60_000).toISOString() : undefined,
      createdAt: new Date(now).toISOString(),
    };
    this.jobs.set(id, job);
    return job;
  }

  /** Dequeue up to `limit` jobs whose dependencies are all `done`. */
  dequeueReady(limit = 1): QueuedAgentJob[] {
    const candidates = [...this.jobs.values()]
      .filter((job) => {
        if (job.status !== "queued") return false;
        return job.dependsOn.every((depId) => this.jobs.get(depId)?.status === "done");
      })
      .sort((a, b) => b.priority - a.priority || a.createdAt.localeCompare(b.createdAt));

    const picked = candidates.slice(0, limit);
    const ts = new Date().toISOString();
    for (const job of picked) {
      job.status = "running";
      job.attempts += 1;
      job.startedAt = ts;
    }
    return picked;
  }

  markDone(jobId: string): QueuedAgentJob | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    job.status = "done";
    job.finishedAt = new Date().toISOString();
    return job;
  }

  markFailed(jobId: string, errorMessage: string): QueuedAgentJob | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    job.error = errorMessage;
    if (job.attempts < job.maxAttempts) {
      job.status = "queued";
    } else {
      job.status = "dead_letter";
      job.finishedAt = new Date().toISOString();
    }
    return job;
  }

  slaBreaches(nowMs = Date.now()): QueuedAgentJob[] {
    return [...this.jobs.values()].filter(
      (j) =>
        (j.status === "queued" || j.status === "running") &&
        j.slaDeadlineAt !== undefined &&
        Date.parse(j.slaDeadlineAt) < nowMs,
    );
  }

  stats() {
    const counts: Record<QueuedTaskStatus, number> = {
      queued: 0,
      running: 0,
      done: 0,
      failed: 0,
      dead_letter: 0,
    };
    for (const j of this.jobs.values()) {
      counts[j.status] += 1;
    }
    return { total: this.jobs.size, ...counts };
  }
}
