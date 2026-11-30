import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { PrintStudio } from "@/components/reviews/print-studio";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardPrintStudioPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const locations = await reviews.listLocations(user.id);
  const baseUrl = process.env.PUBLIC_URL?.trim() || "http://localhost:4820";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Print & share studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate QR signs, receipt footers, and SMS/email scripts across all locations.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Locations
        </Button>
      </div>

      <PrintStudio baseUrl={baseUrl} locations={locations} />
    </div>
  );
}
