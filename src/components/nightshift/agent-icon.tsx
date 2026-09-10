import {
  BarChart3Icon,
  BriefcaseIcon,
  CodeIcon,
  HeadphonesIcon,
  MailIcon,
  MegaphoneIcon,
  SearchIcon,
  ShareIcon,
  SwordsIcon,
} from "lucide-react";
import type { AgentKey } from "@/lib/nightshift/types";

const ICONS: Record<AgentKey, typeof BriefcaseIcon> = {
  ceo: BriefcaseIcon,
  research: SearchIcon,
  competitors: SwordsIcon,
  social: ShareIcon,
  outreach: MailIcon,
  support: HeadphonesIcon,
  ads: MegaphoneIcon,
  finance: BarChart3Icon,
  engineer: CodeIcon,
};

const TONES: Record<AgentKey, string> = {
  ceo: "bg-violet-600/10 text-violet-700 dark:text-violet-300",
  research: "bg-sky-600/10 text-sky-700 dark:text-sky-300",
  competitors: "bg-rose-600/10 text-rose-700 dark:text-rose-300",
  social: "bg-pink-600/10 text-pink-700 dark:text-pink-300",
  outreach: "bg-amber-600/10 text-amber-700 dark:text-amber-300",
  support: "bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  ads: "bg-orange-600/10 text-orange-700 dark:text-orange-300",
  finance: "bg-teal-600/10 text-teal-700 dark:text-teal-300",
  engineer: "bg-indigo-600/10 text-indigo-700 dark:text-indigo-300",
};

export function AgentIcon({ agent, className = "size-9" }: { agent: AgentKey; className?: string }) {
  const Icon = ICONS[agent];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${TONES[agent]} ${className}`}>
      <Icon className="size-[45%]" />
    </span>
  );
}
