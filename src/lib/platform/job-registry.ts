/**
 * Background job registry tracking recurring timers, last execution status,
 * duration histograms, and overlap guards.
 */

export interface RegisteredJob {
  id: string;
  name: string;
  intervalDesc: string;
  running: boolean;
  runCount: number;
  failureCount: number;
  lastRunAt?: string;
  lastDurationMs?: number;
  lastError?: string;
}

class BackgroundJobRegistry {
  private readonly jobs = new Map<string, RegisteredJob>();

  register(id: string, name: string, intervalDesc: string): RegisteredJob {
    const existing = this.jobs.get(id);
    if (existing) return existing;
    const job: RegisteredJob = {
      id,
      name,
      intervalDesc,
      running: false,
      runCount: 0,
      failureCount: 0,
    };
    this.jobs.set(id, job);
    return job;
  }

  async runExclusive<T>(id: string, fn: () => Promise<T>): Promise<{ skipped: boolean; result?: T }> {
    const job = this.jobs.get(id);
    if (!job) throw new Error(`Job "${id}" is not registered`);
    if (job.running) return { skipped: true };

    job.running = true;
    const started = Date.now();
    try {
      const result = await fn();
      job.runCount += 1;
      job.lastRunAt = new Date().toISOString();
      job.lastDurationMs = Date.now() - started;
      job.lastError = undefined;
      return { skipped: false, result };
    } catch (err) {
      job.runCount += 1;
      job.failureCount += 1;
      job.lastRunAt = new Date().toISOString();
      job.lastDurationMs = Date.now() - started;
      job.lastError = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      job.running = false;
    }
  }

  list(): RegisteredJob[] {
    return [...this.jobs.values()];
  }
}

export const jobRegistry = new BackgroundJobRegistry();
