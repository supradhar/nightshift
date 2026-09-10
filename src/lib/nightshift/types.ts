export type AgentKey =
  | "ceo"
  | "research"
  | "competitors"
  | "social"
  | "outreach"
  | "support"
  | "ads"
  | "finance"
  | "engineer";

export const AGENT_KEYS: AgentKey[] = [
  "ceo",
  "research",
  "competitors",
  "social",
  "outreach",
  "support",
  "ads",
  "finance",
  "engineer",
];

export type TierKey = "free" | "standard" | "pro" | "max" | "max2" | "max3";

export type CompanyStatus = "planning" | "building" | "shipping" | "live";
export type WebsiteStatus = "not_started" | "under_construction" | "live";

/** How often the scheduler starts a full agent cycle. Default is 24/7. */
export type RunCadence = "always" | "hourly" | "every4h" | "nightly";

export const RUN_CADENCES: RunCadence[] = ["always", "hourly", "every4h", "nightly"];

export const CADENCE_GAP_MS: Record<Exclude<RunCadence, "nightly">, number> = {
  always: 15 * 60_000,
  hourly: 60 * 60_000,
  every4h: 4 * 60 * 60_000,
};

export const CADENCE_LABELS: Record<RunCadence, string> = {
  always: "24/7",
  hourly: "Every hour",
  every4h: "Every 4 hours",
  nightly: "Once a night",
};

export const CADENCE_HELP: Record<RunCadence, string> = {
  always: "Starts as soon as you save, then again about 15 minutes after each cycle finishes. Each cycle uses one credit.",
  hourly: "Starts as soon as you save, then once an hour.",
  every4h: "Starts as soon as you save, then every four hours.",
  nightly: "One full cycle at the hour you pick, in your timezone.",
};

export function companyCadence(c: { runCadence?: RunCadence }): RunCadence {
  return c.runCadence ?? "always";
}

export function companyAutoRun(c: { autoRun?: boolean }): boolean {
  return c.autoRun !== false;
}

export function cadenceScheduleLabel(c: {
  autoRun?: boolean;
  runCadence?: RunCadence;
  runHour: number;
  timezone: string;
}): string {
  if (!companyAutoRun(c)) return "Manual only";
  const cadence = companyCadence(c);
  if (cadence === "nightly") return `Nightly at ${String(c.runHour).padStart(2, "0")}:00 ${c.timezone}`;
  if (cadence === "hourly") return `Hourly · ${c.timezone}`;
  if (cadence === "every4h") return `Every 4 hours · ${c.timezone}`;
  return "24/7 auto";
}

/** True while a cycle is queued (before the first agent task exists). */
export function cycleQueued(c: { pendingCycleAt?: string }): boolean {
  if (!c.pendingCycleAt) return false;
  const at = Date.parse(c.pendingCycleAt);
  return Number.isFinite(at) && Date.now() - at < 10 * 60_000;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string;
  /** Set once the outreach agent has emailed this lead. */
  contactedAt?: string;
  lastSubject?: string;
  /** 1, 2 or 3 — which email in the sequence was last sent. */
  sequenceStep?: number;
  lastEmailedAt?: string;
  /** waitlist = opted in on /c/<slug>; paste = founder-supplied list. */
  source?: "paste" | "waitlist";
}

export interface InboxMessage {
  id: string;
  from: string;
  body: string;
  receivedAt: string;
  /** Reply drafted by the support agent. */
  draftReply?: string;
  draftedAt?: string;
  /** Set when the founder sends the reply. */
  sentAt?: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  kind: "revenue" | "expense";
  label: string;
  amount: number;
}

export type MailMode = "resend" | "smtp" | "outbox";

export interface SentEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  mode: MailMode;
  delivered: boolean;
  sentAt: string;
}

export type SocialPlatform = "x" | "linkedin" | "instagram" | "other";

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  body: string;
  status: "draft" | "published";
  publishedAt: string;
  webhookOk?: boolean;
}

export type AdChannel = "meta" | "google";
export type CampaignStatus = "draft" | "live" | "paused";

export interface AdCampaign {
  id: string;
  name: string;
  channel: AdChannel;
  status: CampaignStatus;
  dailyBudget: number;
  headline: string;
  primaryText: string;
  targeting: string;
  createdAt: string;
  launchedAt?: string;
}

/** A file the founder uploaded as part of the company brief. */
export interface BriefFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  text: string;
  uploadedAt: string;
}

export interface AccountConnections {
  userId: string;
  resendApiKey?: string;
  smtpHost?: string;
  smtpPort?: string;
  smtpUser?: string;
  smtpPass?: string;
  smtpFrom?: string;
  /** Discord incoming webhook — free, no Zapier. */
  discordWebhookUrl?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  /** Optional generic JSON hook (Make.com / n8n). Zapier Catch Hook is paid; skip it. */
  socialWebhookUrl?: string;
  adsWebhookUrl?: string;
  updatedAt: string;
}

export interface Company {
  id: string;
  userId: string;
  slug: string;
  name: string;
  /** Idea and offer — any length. */
  idea: string;
  description: string;
  targetCustomer: string;
  status: CompanyStatus;
  websiteStatus: WebsiteStatus;
  /** Generated landing page (HTML) served at /nightshift/site/[slug]. */
  websiteHtml?: string;
  websiteUpdatedAt?: string;
  /** Optional external site the owner already has. */
  externalUrl?: string;
  agents: Record<AgentKey, { enabled: boolean; lastRunAt?: string }>;
  timezone: string;
  /** Local hour (0–23) used when cadence is nightly. */
  runHour: number;
  /** How often the scheduler starts a new cycle. Default: always (24/7). */
  runCadence: RunCadence;
  /** When false, only manual / onboarding runs. Default: true. */
  autoRun: boolean;
  lastCycleAt?: string;
  /** Local date (YYYY-MM-DD) of the last finished cycle. */
  lastCycleDate?: string;
  lastSummaryDate?: string;
  /** Set just before a cycle is queued so the UI shows work immediately. */
  pendingCycleAt?: string;
  leads: Lead[];
  inbox: InboxMessage[];
  ledger: LedgerEntry[];
  sent: SentEmail[];
  posts: SocialPost[];
  campaigns: AdCampaign[];
  /** Founder-uploaded PDFs, Word docs, notes — agents read these on every run. */
  briefFiles: BriefFile[];
  createdAt: string;
  updatedAt: string;
}

export type DocumentKind =
  | "mission"
  | "market_research"
  | "competitor_research"
  | "content_calendar"
  | "outreach_sequence"
  | "support_playbook"
  | "ad_plan"
  | "finance_report"
  | "website_spec"
  | "morning_plan"
  | "evening_summary";

export interface CompanyDocument {
  id: string;
  companyId: string;
  kind: DocumentKind;
  title: string;
  /** Markdown. */
  content: string;
  agent: AgentKey;
  createdAt: string;
}

export type TaskStatus = "running" | "done" | "failed" | "skipped";
export type TaskTrigger = "schedule" | "manual" | "onboarding";

export interface AgentTask {
  id: string;
  companyId: string;
  agent: AgentKey;
  title: string;
  status: TaskStatus;
  trigger: TaskTrigger;
  credits: number;
  startedAt: string;
  finishedAt?: string;
  /** One or two sentences shown in the activity feed. */
  summary?: string;
  /** Full markdown output. */
  output?: string;
  error?: string;
  /** Side effects the agent performed (emails sent, posts published, ...). */
  actions?: string[];
}

export interface Subscription {
  userId: string;
  tier: TierKey;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  /** ISO date (YYYY-MM-DD) the current credit period started. */
  periodStart: string;
  creditsUsed: number;
  updatedAt: string;
}

export const DOCUMENT_LABELS: Record<DocumentKind, string> = {
  mission: "Mission & strategy",
  market_research: "Market research",
  competitor_research: "Competitor research",
  content_calendar: "Social content",
  outreach_sequence: "Outreach emails",
  support_playbook: "Support playbook",
  ad_plan: "Ad plan",
  finance_report: "Finance report",
  website_spec: "Website",
  morning_plan: "Morning plan",
  evening_summary: "Evening summary",
};

export const STATUS_LABELS: Record<CompanyStatus, string> = {
  planning: "Planning",
  building: "Building",
  shipping: "Shipping",
  live: "Live",
};

export const WEBSITE_LABELS: Record<WebsiteStatus, string> = {
  not_started: "Not started",
  under_construction: "Under construction",
  live: "Live",
};
