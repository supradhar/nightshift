"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SearchIcon } from "lucide-react";
import type { SearchMatch } from "@/lib/nightshift/knowledge/bm25";
import type { TextChunk } from "@/lib/nightshift/knowledge/chunker";
import type { ExecutiveDigest } from "@/lib/nightshift/comms/digest";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function KnowledgeSearchPanel({
  slug,
  indexedCount,
  digest,
}: {
  slug: string;
  indexedCount: number;
  digest: ExecutiveDigest;
}) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [chunks, setChunks] = useState<Array<TextChunk & { score: number; matchedTerms: string[] }>>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/nightshift/${slug}/search?q=${encodeURIComponent(query)}`);
      const data = (await res.json()) as {
        matches?: SearchMatch[];
        chunks?: Array<TextChunk & { score: number; matchedTerms: string[] }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Search failed");
      setMatches(data.matches ?? []);
      setChunks(data.chunks ?? []);
      setSearched(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>BM25 knowledge & brief search</CardTitle>
          <CardDescription>
            Full-text search across {indexedCount} agent documents, uploaded brief files, and knowledge base articles.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={runSearch} className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pricing, competitors, outreach, onboarding..."
            />
            <Button type="submit" disabled={busy}>
              <SearchIcon data-icon="inline-start" /> Search
            </Button>
          </form>

          {searched && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Top document matches ({matches.length})
                </p>
                {matches.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No matching documents found.</p>
                ) : (
                  <div className="space-y-2">
                    {matches.map((m) => (
                      <div key={m.id} className="rounded-xl border border-border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{m.title}</span>
                          <Badge variant="secondary">BM25 {m.score}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{m.snippet}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {chunks.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Relevant sections ({chunks.length})
                  </p>
                  <div className="space-y-2">
                    {chunks.map((c) => (
                      <div key={c.id} className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">
                            {c.sourceTitle} · {c.heading}
                          </span>
                          <Badge variant="outline">{c.tokens} tokens</Badge>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{c.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{digest.headline}</CardTitle>
          <CardDescription>Auto-compiled daily executive summary & prioritized action items.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-4">
            <MiniStat label="Waitlist" value={String(digest.metrics.waitlistCount)} />
            <MiniStat label="Paid orders" value={String(digest.metrics.paidOrdersCount)} />
            <MiniStat label="Net ledger" value={`$${digest.metrics.netUsd}`} />
            <MiniStat label="Quality score" value={`${digest.metrics.qualityScore}/100`} />
          </div>
          <div>
            <p className="mb-1.5 font-medium">Recommended actions</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {digest.actionItems.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold">{value}</p>
    </div>
  );
}
