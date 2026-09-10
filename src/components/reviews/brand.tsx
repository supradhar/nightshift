import Link from "next/link";
import { StarIcon } from "lucide-react";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="flex size-7 items-center justify-center rounded-lg bg-amber-400 text-white">
        <StarIcon className="size-4 fill-current" />
      </span>
      TapReview
    </Link>
  );
}
