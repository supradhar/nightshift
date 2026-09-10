"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { productStore } from "./store";

export async function updateProductPlan(fd: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const id = String(fd.get("id") ?? "");
  const company = await nightshift.getCompany(id);
  if (!company || company.userId !== user.id) return;
  const name = String(fd.get("planName") ?? "Monthly").trim().slice(0, 60) || "Monthly";
  const dollars = Number.parseFloat(String(fd.get("price") ?? "29"));
  const priceCents = Math.max(100, Math.round((Number.isFinite(dollars) ? dollars : 29) * 100));
  await productStore.update(company.slug, (p) => {
    p.plan = { name, priceCents, interval: "month" };
  });
  revalidatePath(`/nightshift/dashboard/${company.slug}/stack`);
}
