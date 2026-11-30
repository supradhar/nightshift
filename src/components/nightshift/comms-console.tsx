"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { OutreachFunnelMetrics } from "@/lib/nightshift/comms/campaign-analytics";
import type { DomainDnsChecklist, SubjectScoreReport, WarmupDay } from "@/lib/nightshift/comms/deliverability";
import type { ClassifiedSupportMessage } from "@/lib/nightshift/comms/inbound-router";
import type { InboxMessage } from "@/lib/nightshift/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function CommsConsole({
  slug,
  funnel,
  inboxItems,
  warmup,
  initialDns,
}: {
  slug: string;
  funnel: OutreachFunnelMetrics;
  inboxItems: Array<{ message: InboxMessage; classification: ClassifiedSupportMessage }>;
  warmup: WarmupDay[];
  initialDns: DomainDnsChecklist;
}) {
  const [subject, setSubject] = useState(`Quick question about ${slug}`);
  const [score, setScore] = useState<SubjectScoreReport | null>(null);
  const [dns] = useState(initialDns);
  const [busy, setBusy] = useState(false);

  async function checkSubject(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/nightshift/${slug}/comms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject }),
      });
      const data = (await res.json()) as { subjectScore?: SubjectScoreReport; error?: string };
      if (!res.ok || !data.subjectScore) throw new Error(data.error ?? "Check failed");
      setScore(data.subjectScore);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat title="Outbound leads" value={String(funnel.outboundLeads)} sub={`${funnel.contactedPct}% contacted`} />
        <Stat title="Step 1 / 2 / 3" value={`${funnel.step1Sent} / ${funnel.step2Sent} / ${funnel.step3Sent}`} sub={`${funnel.step0Waiting} queued`} />
        <Stat title="Waitlist signups" value={String(funnel.waitlistLeads)} sub="From /c/[slug]" />
        <Stat title="Delivered emails" value={String(funnel.deliveredEmails)} sub={`${funnel.outboxMockEmails} outbox`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subject-line spam & clarity scorer</CardTitle>
          <CardDescription>Test outbound subject lines before sending to leads.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={checkSubject} className="flex gap-2">
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            <Button type="submit" disabled={busy}>
              Score subject
            </Button>
          </form>
          {score && (
            <div className="rounded-xl border border-border p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">Deliverability score</span>
                <Badge variant={score.score >= 80 ? "default" : "secondary"}>{score.score}/100</Badge>
              </div>
              {score.warnings.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
                  {score.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>DNS authentication checklist ({dns.domain})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 font-mono text-xs">
          <p className="rounded-lg border border-border p-2">SPF: {dns.spfRecord}</p>
          <p className="rounded-lg border border-border p-2">DMARC: {dns.dmarcRecord}</p>
          <p className="font-sans text-muted-foreground">{dns.dkimHint}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Inbound support triage ({inboxItems.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {inboxItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">No inbound support messages.</p>
          ) : (
            inboxItems.map(({ message, classification }) => (
              <div key={message.id} className="rounded-xl border border-border p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{message.from}</span>
                  <div className="flex gap-1.5">
                    <Badge variant="secondary">{classification.category}</Badge>
                    <Badge variant={classification.priority === "urgent" ? "destructive" : "outline"}>
                      {classification.priority}
                    </Badge>
                  </div>
                </div>
                <p className="mt-1 text-muted-foreground">{message.body}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>21-day domain warm-up ramp</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-7">
          {warmup.map((w) => (
            <div key={w.day} className="rounded-lg border border-border p-2 text-xs">
              <p className="font-medium">Day {w.day}</p>
              <p className="text-muted-foreground">{w.maxEmails}/day</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
