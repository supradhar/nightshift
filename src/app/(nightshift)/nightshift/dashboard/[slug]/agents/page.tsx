import Link from "next/link";
import { LockIcon, PauseIcon, PlayIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { creditState } from "@/lib/nightshift/runner";
import { toggleAgent } from "@/lib/nightshift/actions";
import { AGENTS } from "@/lib/nightshift/agents";
import { DOCUMENT_LABELS } from "@/lib/nightshift/types";
import { relativeTime } from "@/lib/format";
import { AgentIcon } from "@/components/nightshift/agent-icon";
import { LiveRefresh, RunAgentButton } from "@/components/nightshift/run-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AgentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, company } = await loadOwnedCompany(slug);
  const [tasks, credits] = await Promise.all([nightshift.listTasks(company.id, 50), creditState(user.id)]);
  const running = new Set(tasks.filter((t) => t.status === "running").map((t) => t.agent));
  const base = `/nightshift/dashboard/${company.slug}`;

  return (
    <div className="grid gap-6">
      <LiveRefresh active={running.size > 0} />
      <div>
        <h2 className="text-lg font-semibold">Agents</h2>
        <p className="text-sm text-muted-foreground">
          The cycle runs every enabled agent in this order, then the CEO writes the morning plan. Auto 24/7 is on by default.
          Running one agent on demand costs one credit.
        </p>
      </div>
      <ul className="grid gap-3">
        {AGENTS.map((a) => {
          const setting = company.agents[a.key];
          const locked = a.premium && !credits.tier.ads && !credits.unlimited;
          const isRunning = running.has(a.key);
          const lastTask = tasks.find((t) => t.agent === a.key && t.status !== "running");
          return (
            <li key={a.key} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start gap-4">
                <AgentIcon agent={a.key} className="size-11" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{a.name}</h3>
                    <span className="text-xs text-muted-foreground">{a.role}</span>
                    {locked ? (
                      <Badge variant="outline"><LockIcon data-icon="inline-start" />Pro and up</Badge>
                    ) : isRunning ? (
                      <Badge>Running</Badge>
                    ) : setting?.enabled ? (
                      <Badge variant="secondary">Scheduled · {a.schedule}</Badge>
                    ) : (
                      <Badge variant="outline">Paused</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Produces: {DOCUMENT_LABELS[a.document]}
                    {setting?.lastRunAt ? ` · Last ran ${relativeTime(setting.lastRunAt)}` : " · Has not run yet"}
                    {lastTask?.status === "failed" ? ` · Last run failed: ${lastTask.error}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!locked && (
                    <form action={toggleAgent}>
                      <input type="hidden" name="id" value={company.id} />
                      <input type="hidden" name="agent" value={a.key} />
                      <input type="hidden" name="enabled" value={setting?.enabled ? "false" : "true"} />
                      <Button type="submit" size="sm" variant="ghost">
                        {setting?.enabled ? <PauseIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
                        {setting?.enabled ? "Pause" : "Enable"}
                      </Button>
                    </form>
                  )}
                  {locked ? (
                    <Button size="sm" variant="outline" render={<Link href="/nightshift/dashboard/billing" />}>
                      Upgrade
                    </Button>
                  ) : (
                    <RunAgentButton companyId={company.id} agent={a.key} disabled={isRunning} />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Outputs land in <Link href={`${base}/documents`} className="underline-offset-4 hover:underline">Documents</Link>; every run is logged in{" "}
        <Link href={`${base}/activity`} className="underline-offset-4 hover:underline">Activity</Link>.
      </p>
    </div>
  );
}
