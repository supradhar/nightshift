import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { BatchImportConsole } from "@/components/reviews/batch-import-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardImportPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const locations = await reviews.listLocations(user.id);
  const limit = PLAN_LIMITS[user.plan].locations;
  const remainingSlots = Math.max(0, limit - locations.length);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bulk location import</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Provision multiple TapReview links and QR signs from a single CSV upload.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Locations
        </Button>
      </div>

      <BatchImportConsole remainingSlots={remainingSlots} />
    </div>
  );
}
