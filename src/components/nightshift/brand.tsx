import Link from "next/link";
import { MoonStarIcon } from "lucide-react";

export function NightshiftBrand({ href = "/nightshift", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-violet-600 text-white">
        <MoonStarIcon className="size-4" />
      </span>
      Nightshift
    </Link>
  );
}
