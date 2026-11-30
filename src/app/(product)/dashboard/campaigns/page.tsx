import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { reviewCampaignStore } from "@/lib/reviews/analytics/campaigns";
import { CampaignsConsole } from "@/components/reviews/campaigns-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardCampaignsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [locations, campaigns] = await Promise.all([
    reviews.listLocations(user.id),
    reviewCampaignStore.listForUser(user.id),
  ]);
  const baseUrl = process.env.PUBLIC_URL?.trim() || "http://localhost:4820";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Attribution campaigns</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create policy-compliant QR, SMS, and receipt campaigns with tagged tracking links.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Locations
        </Button>
      </div>

      <CampaignsConsole baseUrl={baseUrl} locations={locations} initialCampaigns={campaigns} />
    </div>
  );
}
