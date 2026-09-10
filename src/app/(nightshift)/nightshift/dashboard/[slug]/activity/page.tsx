import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { TaskFeed } from "@/components/nightshift/task-feed";
import { LiveRefresh } from "@/components/nightshift/run-controls";
import { cycleQueued } from "@/lib/nightshift/types";

export const dynamic = "force-dynamic";

export default async function ActivityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const tasks = await nightshift.listTasks(company.id, 200);
  const running = tasks.some((t) => t.status === "running");
  const done = tasks.filter((t) => t.status === "done").length;
  const credits = tasks.reduce((s, t) => s + t.credits, 0);

  return (
    <div className="grid gap-6">
      <LiveRefresh active={running || cycleQueued(company)} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Activity</h2>
          <p className="text-sm text-muted-foreground">Every task the agents ran, with the full output. Click a row to expand it.</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {tasks.length} tasks · {done} completed · {credits} credit{credits === 1 ? "" : "s"} spent on demand
        </p>
      </div>
      <section className="rounded-2xl border border-border bg-card px-5">
        <TaskFeed tasks={tasks} />
      </section>
    </div>
  );
}
