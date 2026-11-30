import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";

export async function loadCompanyProductApp(slug: string) {
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const [product, customer] = await Promise.all([
    ensureProvisioned(company),
    getProductCustomer(slug),
  ]);
  return { company, product, customer };
}
