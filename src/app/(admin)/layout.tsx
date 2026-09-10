import { AppShell } from "@/components/app-shell";
import { adminPassword } from "@/lib/admin-auth";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AppShell unprotected={!adminPassword()}>{children}</AppShell>;
}
