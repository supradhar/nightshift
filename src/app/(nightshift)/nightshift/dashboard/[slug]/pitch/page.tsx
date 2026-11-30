import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { generateCompanyPitchDeck } from "@/lib/nightshift/intelligence/pitch-deck";
import { PitchDeckPanel } from "@/components/nightshift/pitch-deck-panel";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyPitchDeckPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const [product, docs] = await Promise.all([
    ensureProvisioned(company),
    nightshift.listDocuments(company.id),
  ]);
  const deck = generateCompanyPitchDeck(company, product, docs);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} pitch deck</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            10-slide narrative generated from your brief, vertical benchmarks, and live traction.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <PitchDeckPanel deck={deck} />
    </div>
  );
}
