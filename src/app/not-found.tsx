import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        That workflow may have been deleted, or the link is wrong.
      </p>
      <Button className="mt-6" render={<Link href="/workflows" />}>
        Back to workflows
      </Button>
    </div>
  );
}
