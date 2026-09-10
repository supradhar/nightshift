import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "./store";

export const NS_HOME = "/nightshift/dashboard";

export async function requireNightshiftUser(nextPath = NS_HOME) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function loadOwnedCompany(slug: string) {
  const user = await requireNightshiftUser(`${NS_HOME}/${slug}`);
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) notFound();
  return { user, company };
}
