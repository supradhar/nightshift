import { engineStatus } from "@/lib/engine/scheduler";
import { store } from "@/lib/engine/store";
import { json } from "@/lib/api";

export async function GET() {
  return json({ ...engineStatus(), stats: await store.stats() });
}
