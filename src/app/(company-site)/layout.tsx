import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s", default: "Company site" },
};

export default function CompanySiteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
