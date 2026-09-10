import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s · Nightshift", default: "Nightshift" },
};

export default function NightshiftGroupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
