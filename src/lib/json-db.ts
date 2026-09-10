import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Tiny JSON-file database with an in-memory cache and serialized atomic writes.
 * Good for a single always-on Node process; swap for SQLite/Postgres when a
 * second instance or tens of thousands of rows show up.
 */
export function dataDir() {
  return process.env.FLOWFORGE_DATA_DIR
    ? path.resolve(process.env.FLOWFORGE_DATA_DIR)
    : path.join(process.cwd(), "data");
}

export function createJsonDb<T extends object>(fileName: string, empty: () => T) {
  const dir = dataDir();
  const file = path.join(dir, fileName);
  const key = `__jsondb:${fileName}`;
  const g = globalThis as unknown as Record<string, { data?: T; write?: Promise<void>; update?: Promise<void> }>;
  g[key] ??= {};
  const slot = g[key];

  /** Fill in collections added after the file (or the HMR-cached object) was created. */
  function withDefaults(data: T): T {
    const defaults = empty() as Record<string, unknown>;
    const target = data as Record<string, unknown>;
    for (const k of Object.keys(defaults)) {
      if (target[k] === undefined) target[k] = defaults[k];
    }
    return data;
  }

  async function read(): Promise<T> {
    if (slot.data) return withDefaults(slot.data);
    try {
      const raw = await fs.readFile(file, "utf8");
      slot.data = withDefaults(JSON.parse(raw) as T);
    } catch {
      slot.data = empty();
    }
    return slot.data;
  }

  async function write(): Promise<void> {
    const data = slot.data;
    if (!data) return;
    const prev = slot.write ?? Promise.resolve();
    const next = prev.then(async () => {
      await fs.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
      await fs.rename(tmp, file);
    });
    slot.write = next.catch(() => undefined);
    await next;
  }

  return {
    read,
    /** Mutate the data in place, then persist. Serialized so concurrent agents cannot clobber writes. */
    async update<R>(fn: (data: T) => R | Promise<R>): Promise<R> {
      const run = async () => {
        const data = await read();
        const result = await fn(data);
        await write();
        return result;
      };
      const next = (slot.update ?? Promise.resolve()).then(run, run);
      slot.update = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    },
  };
}
