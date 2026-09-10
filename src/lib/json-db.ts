import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Tiny JSON-file database with an in-memory cache and serialized atomic writes.
 * Good for a single always-on Node process; swap for SQLite/Postgres when a
 * second instance or tens of thousands of rows show up.
 */
export function createJsonDb<T extends object>(fileName: string, empty: () => T) {
  const dir = process.env.FLOWFORGE_DATA_DIR
    ? path.resolve(process.env.FLOWFORGE_DATA_DIR)
    : path.join(process.cwd(), "data");
  const file = path.join(dir, fileName);
  const key = `__jsondb:${fileName}`;
  const g = globalThis as unknown as Record<string, { data?: T; write?: Promise<void> }>;
  g[key] ??= {};
  const slot = g[key];

  async function read(): Promise<T> {
    if (slot.data) return slot.data;
    try {
      const raw = await fs.readFile(file, "utf8");
      slot.data = { ...empty(), ...(JSON.parse(raw) as Partial<T>) };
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
      await fs.mkdir(dir, { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
      await fs.rename(tmp, file);
    });
    slot.write = next.catch(() => undefined);
    await next;
  }

  return {
    read,
    /** Mutate the data in place, then persist. */
    async update<R>(fn: (data: T) => R | Promise<R>): Promise<R> {
      const data = await read();
      const result = await fn(data);
      await write();
      return result;
    },
  };
}
