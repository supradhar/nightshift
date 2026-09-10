"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "./store";

const HOME = "/nightshift/dashboard";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function deleteBriefFile(fd: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(HOME)}`);
  const id = str(fd, "id");
  const fileId = str(fd, "fileId");
  const company = await nightshift.getCompany(id);
  if (!company || company.userId !== user.id) return;
  await nightshift.mutateCompany(id, (c) => {
    c.briefFiles = c.briefFiles.filter((f) => f.id !== fileId);
  });
  revalidatePath(`${HOME}/${company.slug}`, "layout");
}
