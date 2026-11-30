import type { Company } from "@/lib/nightshift/types";

/**
 * Industry vertical blueprints and classification heuristics for Nightshift companies.
 * Provides unit-economics benchmarks, compliance checklists, channel mixes,
 * and recommended product entity models tailored to the company's domain.
 */

export type VerticalId =
  | "b2b_saas"
  | "local_services"
  | "fintech_accounting"
  | "healthcare_clinic"
  | "ecommerce_dtc"
  | "devtools_api"
  | "edtech_cohort"
  | "real_estate"
  | "legal_compliance"
  | "logistics_dispatch";

export interface VerticalBenchmarks {
  targetLtvCacRatio: number;
  maxMonthlyChurnPct: number;
  targetGrossMarginPct: number;
  maxPaybackMonths: number;
  typicalTrialDays: number;
  suggestedStarterPriceUsd: number;
  suggestedProPriceUsd: number;
}

export interface VerticalBlueprint {
  id: VerticalId;
  name: string;
  summary: string;
  keywords: string[];
  idealCustomerProfile: string;
  primaryPain: string;
  topChannels: string[];
  complianceChecklist: string[];
  recommendedEntities: Array<{
    key: string;
    label: string;
    coreFields: string[];
  }>;
  onboardingMilestones: string[];
  benchmarks: VerticalBenchmarks;
  agentGuidance: {
    ceo: string;
    research: string;
    outreach: string;
    ads: string;
    engineer: string;
  };
}

export const VERTICAL_BLUEPRINTS: VerticalBlueprint[] = [
  {
    id: "b2b_saas",
    name: "B2B SaaS & Workflow Software",
    summary: "Recurring subscription software solving team coordination, reporting, or operational bottlenecks.",
    keywords: ["saas", "b2b", "dashboard", "workflow", "crm", "team", "workspace", "automation", "analytics", "subscription"],
    idealCustomerProfile: "Operations leads, founders, and department managers at 10–200 person companies.",
    primaryPain: "Fragmented spreadsheets, manual status chasing, and zero real-time visibility across tools.",
    topChannels: ["Founder-led LinkedIn & X", "Targeted cold outbound", "High-intent comparison SEO", "Partner integrations"],
    complianceChecklist: ["SOC 2 readiness controls", "GDPR data export & deletion endpoint", "Role-based access boundaries", "Audit trail on record mutations"],
    recommendedEntities: [
      { key: "workspaces", label: "Workspaces", coreFields: ["name", "plan", "owner_email", "status"] },
      { key: "tasks", label: "Tasks", coreFields: ["title", "assignee", "priority", "due_date", "status"] },
      { key: "accounts", label: "Accounts", coreFields: ["company", "mrr", "health", "renewal_date"] },
    ],
    onboardingMilestones: ["Connect primary data source", "Invite 2+ teammates", "Complete first automated run within 10 minutes"],
    benchmarks: {
      targetLtvCacRatio: 3.5,
      maxMonthlyChurnPct: 3.0,
      targetGrossMarginPct: 80,
      maxPaybackMonths: 9,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 49,
      suggestedProPriceUsd: 149,
    },
    agentGuidance: {
      ceo: "Anchor positioning on measurable hours saved per seat per week and fast time-to-value.",
      research: "Compare per-seat vs usage-based competitors and extract top G2/Reddit switching triggers.",
      outreach: "Lead with a concrete workflow bottleneck and offer a 10-minute custom setup walkthrough.",
      ads: "Target bottom-of-funnel 'alternative to <incumbent>' keywords with clear ROI proof.",
      engineer: "Prioritize CSV import, role assignment, team activity feed, and webhook notifications.",
    },
  },
  {
    id: "local_services",
    name: "Local & Field Services",
    summary: "Scheduling, dispatch, quoting, and customer retention for trades, cleaning, HVAC, landscaping, or repair.",
    keywords: ["cleaning", "plumbing", "hvac", "lawn", "repair", "local", "route", "driver", "dispatch", "appointment", "salon", "dental"],
    idealCustomerProfile: "Owner-operators and office managers running 2–25 trucks, technicians, or service chairs.",
    primaryPain: "Missed calls, double-booked routes, unpaid invoices, and inconsistent Google reviews.",
    topChannels: ["Google Business Profile & Maps", "Doorstep/SMS referral loops", "Local trade Facebook groups", "Direct phone + postcard follow-ups"],
    complianceChecklist: ["TCPA SMS opt-in tracking", "Service address & gate-code privacy", "Invoice tax line clarity", "Policy-compliant review requests"],
    recommendedEntities: [
      { key: "jobs", label: "Jobs", coreFields: ["customer", "address", "technician", "scheduled_day", "status"] },
      { key: "customers", label: "Customers", coreFields: ["name", "phone", "neighborhood", "cadence"] },
      { key: "invoices", label: "Invoices", coreFields: ["job_ref", "amount", "due_date", "paid_status"] },
    ],
    onboardingMilestones: ["Import active customer list", "Publish first weekly route sheet", "Send first automated appointment reminder"],
    benchmarks: {
      targetLtvCacRatio: 4.0,
      maxMonthlyChurnPct: 4.5,
      targetGrossMarginPct: 72,
      maxPaybackMonths: 4,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 39,
      suggestedProPriceUsd: 99,
    },
    agentGuidance: {
      ceo: "Focus on protecting technician utilization and eliminating no-shows.",
      research: "Analyze local directories, competitor pricing tiers, and dispatch pain points.",
      outreach: "Keep messages under 80 words; emphasize filling empty route slots and faster invoicing.",
      ads: "Geo-target metro service hubs with mobile-first lead capture and call extensions.",
      engineer: "Ensure printable route/driver sheets, neighborhood clustering, and mobile-friendly status toggles.",
    },
  },
  {
    id: "fintech_accounting",
    name: "Fintech, Billing & Bookkeeping",
    summary: "Cash-flow tracking, invoicing reconciliation, expense controls, and automated financial operations.",
    keywords: ["finance", "invoice", "accounting", "tax", "payroll", "ledger", "payment", "treasury", "expense", "reconcile", "fintech"],
    idealCustomerProfile: "Controllers, fractional CFOs, and SMB founders reconciling multi-channel revenue.",
    primaryPain: "Month-end close delays, uncategorized spend, failed renewals, and manual spreadsheet reconciliation.",
    topChannels: ["Accountant & bookkeeper partner channels", "CFO communities", "Tax-season search intent", "Stripe/QuickBooks ecosystem listings"],
    complianceChecklist: ["Immutable ledger audit log", "Dual-control approval for payouts", "PII & bank-account masking", "CSV formula-injection sanitization"],
    recommendedEntities: [
      { key: "transactions", label: "Transactions", coreFields: ["date", "counterparty", "category", "amount", "status"] },
      { key: "invoices", label: "Invoices", coreFields: ["client", "amount", "due_date", "state"] },
      { key: "budgets", label: "Budgets", coreFields: ["department", "monthly_cap", "actual", "owner"] },
    ],
    onboardingMilestones: ["Import historical ledger CSV", "Configure close checklist", "Generate first variance report"],
    benchmarks: {
      targetLtvCacRatio: 4.2,
      maxMonthlyChurnPct: 2.0,
      targetGrossMarginPct: 82,
      maxPaybackMonths: 10,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 79,
      suggestedProPriceUsd: 249,
    },
    agentGuidance: {
      ceo: "Trust and auditability are the moat; avoid aggressive claims without verifiable math.",
      research: "Track incumbent compliance gaps and multi-entity pricing complaints.",
      outreach: "Reference month-end close hours saved and clean audit-ready exports.",
      ads: "Emphasize security, accuracy, and reconciliation speed over generic AI hype.",
      engineer: "Enforce deterministic numeric formatting, immutable audit chains, and clean CSV exports.",
    },
  },
  {
    id: "healthcare_clinic",
    name: "Healthcare, Wellness & Clinic Ops",
    summary: "Patient intake, scheduling, care-plan reminders, and clinic workflow coordination.",
    keywords: ["clinic", "patient", "health", "medical", "therapy", "wellness", "care", "hipaa", "telehealth", "pharmacy", "vet"],
    idealCustomerProfile: "Independent clinic directors, practice managers, and specialty care coordinators.",
    primaryPain: "Paper intake forms, appointment no-shows, and staff burnout from manual follow-up calls.",
    topChannels: ["Specialty medical associations", "EHR integration directories", "Direct practice-manager outreach", "Compliance webinars"],
    complianceChecklist: ["HIPAA-conscious data minimization", "Consent timestamp recording", "Encrypted contact fields", "Role-scoped PHI visibility"],
    recommendedEntities: [
      { key: "patients", label: "Clients", coreFields: ["name", "care_track", "practitioner", "status"] },
      { key: "visits", label: "Visits", coreFields: ["client", "visit_date", "room", "confirmation"] },
      { key: "followups", label: "Follow-ups", coreFields: ["client", "channel", "due_date", "owner"] },
    ],
    onboardingMilestones: ["Publish digital intake form", "Import weekly schedule", "Activate 24-hour reminder cadence"],
    benchmarks: {
      targetLtvCacRatio: 3.8,
      maxMonthlyChurnPct: 2.2,
      targetGrossMarginPct: 78,
      maxPaybackMonths: 8,
      typicalTrialDays: 21,
      suggestedStarterPriceUsd: 99,
      suggestedProPriceUsd: 299,
    },
    agentGuidance: {
      ceo: "Lead with no-show reduction and front-desk hours reclaimed; keep privacy posture explicit.",
      research: "Verify regional telehealth/intake rules and EHR integration gaps.",
      outreach: "Speak to practice managers about patient retention and fewer phone tag cycles.",
      ads: "Highlight HIPAA-ready architecture and zero-training patient intake.",
      engineer: "Keep intake forms accessible, minimal, and audit-logged on every status change.",
    },
  },
  {
    id: "ecommerce_dtc",
    name: "E-Commerce & DTC Operations",
    summary: "Merchandising, inventory forecasting, post-purchase retention, and supplier coordination for online brands.",
    keywords: ["ecommerce", "shopify", "store", "brand", "dtc", "catalog", "sku", "inventory", "cart", "fulfillment", "merch"],
    idealCustomerProfile: "DTC founders and e-commerce ops managers doing $250k–$10M annual GMV.",
    primaryPain: "Stockouts on hero SKUs, rising paid CAC, and low repeat-purchase rates.",
    topChannels: ["Shopify App Store & ecosystem", "DTC operator Slack/Discord communities", "Agency partner referrals", "Case-study teardown threads"],
    complianceChecklist: ["Order webhook HMAC verification", "Customer opt-out enforcement", "Currency & tax rounding accuracy", "Supplier SLA tracking"],
    recommendedEntities: [
      { key: "products", label: "SKUs", coreFields: ["sku", "title", "stock", "reorder_point"] },
      { key: "orders", label: "Orders", coreFields: ["order_no", "customer", "total", "fulfillment"] },
      { key: "suppliers", label: "Suppliers", coreFields: ["vendor", "lead_days", "moq", "status"] },
    ],
    onboardingMilestones: ["Load active SKU catalog", "Set low-stock thresholds", "Configure post-purchase retention trigger"],
    benchmarks: {
      targetLtvCacRatio: 3.2,
      maxMonthlyChurnPct: 5.0,
      targetGrossMarginPct: 75,
      maxPaybackMonths: 5,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 49,
      suggestedProPriceUsd: 179,
    },
    agentGuidance: {
      ceo: "Tie product value directly to margin protection and repeat order lift.",
      research: "Mine Shopify app 1-star reviews to uncover reliability and UX failures.",
      outreach: "Reference specific storefront merchandising or post-purchase gaps observed publicly.",
      ads: "Use concrete AOV/retention lift benchmarks and fast 5-minute install messaging.",
      engineer: "Provide bulk CSV SKU import/export, inventory alerts, and webhook event emitters.",
    },
  },
  {
    id: "devtools_api",
    name: "Developer Tools & Infrastructure APIs",
    summary: "APIs, SDKs, observability, CI/CD automation, and developer productivity platforms.",
    keywords: ["api", "sdk", "cli", "developer", "devops", "deploy", "monitor", "log", "webhook", "agent", "llm", "mcp", "code"],
    idealCustomerProfile: "Staff engineers, platform teams, and technical founders shipping production services.",
    primaryPain: "Fragile glue scripts, noisy alerts, slow debugging loops, and opaque usage costs.",
    topChannels: ["GitHub open-source wedges", "Technical blog deep-dives & benchmarks", "Hacker News / dev Discord launches", "Docs-first SEO"],
    complianceChecklist: ["Scoped hashed API keys", "SSRF & rate-limit protections", "Deterministic webhook signatures", "Prometheus/JSON health endpoints"],
    recommendedEntities: [
      { key: "projects", label: "Projects", coreFields: ["slug", "environment", "region", "status"] },
      { key: "endpoints", label: "Endpoints", coreFields: ["name", "url", "latency_ms", "health"] },
      { key: "incidents", label: "Incidents", coreFields: ["title", "severity", "owner", "state"] },
    ],
    onboardingMilestones: ["Create scoped API key", "Send first authenticated event", "Verify live telemetry metrics"],
    benchmarks: {
      targetLtvCacRatio: 4.5,
      maxMonthlyChurnPct: 2.5,
      targetGrossMarginPct: 85,
      maxPaybackMonths: 8,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 29,
      suggestedProPriceUsd: 149,
    },
    agentGuidance: {
      ceo: "Win developer trust with crisp docs, predictable usage tiers, and zero lock-in.",
      research: "Benchmark latency, pricing cliffs, and self-hosting complaints against incumbents.",
      outreach: "Write concise engineer-to-engineer notes with copy-pasteable curl/SDK examples.",
      ads: "Avoid fluff; lead with architectural diagrams, p99 latency, and generous free tier.",
      engineer: "Ship API key management, webhook signing, and machine-readable observability endpoints.",
    },
  },
  {
    id: "edtech_cohort",
    name: "Education, Coaching & Cohort Platforms",
    summary: "Course delivery, cohort scheduling, student progress tracking, and instructor feedback loops.",
    keywords: ["course", "cohort", "student", "learn", "teach", "coach", "mentor", "academy", "training", "curriculum", "quiz"],
    idealCustomerProfile: "Bootcamp operators, executive coaches, and B2B customer-education leads.",
    primaryPain: "Low cohort completion rates, scattered Zoom/Notion links, and manual assignment grading.",
    topChannels: ["Creator/educator podcasts & newsletters", "LinkedIn thought leadership", "Student showcase referrals", "Community partnerships"],
    complianceChecklist: ["Learner progress privacy", "Cohort seat capacity enforcement", "Refund & trial policy clarity", "Accessible content formatting"],
    recommendedEntities: [
      { key: "cohorts", label: "Cohorts", coreFields: ["name", "start_date", "instructor", "status"] },
      { key: "learners", label: "Learners", coreFields: ["name", "cohort", "progress_pct", "status"] },
      { key: "modules", label: "Modules", coreFields: ["title", "week", "deliverable", "state"] },
    ],
    onboardingMilestones: ["Create first cohort syllabus", "Enroll pilot learners", "Publish weekly milestone check-in"],
    benchmarks: {
      targetLtvCacRatio: 3.4,
      maxMonthlyChurnPct: 4.0,
      targetGrossMarginPct: 82,
      maxPaybackMonths: 5,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 49,
      suggestedProPriceUsd: 149,
    },
    agentGuidance: {
      ceo: "Differentiate on learner completion outcomes rather than another passive video host.",
      research: "Study cohort pricing models and reasons students drop off in week 2–3.",
      outreach: "Highlight higher completion rates and automated accountability check-ins.",
      ads: "Showcase student transformation metrics and turnkey cohort launch templates.",
      engineer: "Include milestone calendars, learner workload balancing, and knowledge base screens.",
    },
  },
  {
    id: "real_estate",
    name: "Real Estate & Property Management",
    summary: "Listing pipelines, tenant communications, maintenance dispatch, and lease renewal tracking.",
    keywords: ["property", "real estate", "tenant", "lease", "rental", "listing", "broker", "hoa", "maintenance", "housing"],
    idealCustomerProfile: "Boutique brokerages and property managers overseeing 20–500 residential or commercial units.",
    primaryPain: "Lost maintenance requests, late rent follow-ups, and slow owner reporting.",
    topChannels: ["Property manager associations", "Brokerage referrals", "Local landlord forums", "Owner ROI calculators"],
    complianceChecklist: ["Fair-housing neutral copy", "Lease notice timestamp logs", "Vendor insurance expiration alerts", "Tenant contact privacy"],
    recommendedEntities: [
      { key: "properties", label: "Properties", coreFields: ["address", "units", "manager", "status"] },
      { key: "tickets", label: "Maintenance", coreFields: ["property", "issue", "vendor", "priority"] },
      { key: "leases", label: "Leases", coreFields: ["unit", "tenant", "end_date", "rent"] },
    ],
    onboardingMilestones: ["Import property portfolio", "Log active maintenance queue", "Send first owner monthly summary"],
    benchmarks: {
      targetLtvCacRatio: 4.0,
      maxMonthlyChurnPct: 2.0,
      targetGrossMarginPct: 79,
      maxPaybackMonths: 7,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 59,
      suggestedProPriceUsd: 199,
    },
    agentGuidance: {
      ceo: "Anchor value on faster maintenance resolution and automated owner packets.",
      research: "Inspect AppFolio/Buildium complaints around minimums and clunky tenant portals.",
      outreach: "Target portfolios with 25–150 doors underserved by enterprise suites.",
      ads: "Emphasize zero per-door bloat and instant vendor dispatch.",
      engineer: "Support printable work orders, lease expiration reminders, and owner ledger exports.",
    },
  },
  {
    id: "legal_compliance",
    name: "Legal, Risk & Compliance Workflows",
    summary: "Contract intake, policy attestations, vendor risk reviews, and regulatory deadline tracking.",
    keywords: ["legal", "contract", "compliance", "policy", "audit", "gdpr", "soc2", "risk", "counsel", "nda", "patent"],
    idealCustomerProfile: "General counsel, compliance managers, and security leads at scaling B2B companies.",
    primaryPain: "Stalled deal reviews in email threads, missed renewal notices, and manual evidence gathering.",
    topChannels: ["GC & legal-ops peer circles", "Security/compliance auditor referrals", "Template-driven inbound SEO", "Procurement partnerships"],
    complianceChecklist: ["Cryptographic audit log verification", "Immutable evidence timestamps", "Strict access control & retention", "Zero unverified legal claims"],
    recommendedEntities: [
      { key: "matters", label: "Matters", coreFields: ["title", "counterparty", "owner", "due_date", "stage"] },
      { key: "controls", label: "Controls", coreFields: ["framework", "control_id", "evidence", "status"] },
      { key: "vendors", label: "Vendors", coreFields: ["name", "tier", "review_date", "risk"] },
    ],
    onboardingMilestones: ["Load active contract or control register", "Assign review owners", "Verify tamper-evident audit chain"],
    benchmarks: {
      targetLtvCacRatio: 4.5,
      maxMonthlyChurnPct: 1.5,
      targetGrossMarginPct: 84,
      maxPaybackMonths: 11,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 129,
      suggestedProPriceUsd: 399,
    },
    agentGuidance: {
      ceo: "Sell cycle-time compression for commercial deals and effortless audit readiness.",
      research: "Map regulatory deadlines and pain points around enterprise CLM implementation times.",
      outreach: "Keep tone measured and precise; emphasize auditability and clear disclaimers.",
      ads: "Lead with 'audit-ready in days, not quarters' and downloadable checklist magnets.",
      engineer: "Prioritize hash-chained audit trails, approval states, and structured compliance exports.",
    },
  },
  {
    id: "logistics_dispatch",
    name: "Logistics, Freight & Supply Chain",
    summary: "Shipment visibility, carrier coordination, dock scheduling, and exception handling.",
    keywords: ["freight", "logistics", "shipping", "fleet", "warehouse", "supply", "carrier", "cargo", "delivery", "courier"],
    idealCustomerProfile: "Logistics coordinators, 3PL operators, and regional fleet dispatchers.",
    primaryPain: "Where-is-my-truck check-in calls, detention fees, and fragmented carrier spreadsheets.",
    topChannels: ["3PL & freight broker networks", "Trade shows & regional logistics forums", "Direct dispatcher outreach", "ROI detention calculators"],
    complianceChecklist: ["Chain-of-custody timestamps", "Carrier document expiration alerts", "Webhook delivery verification", "Exception escalation SLA"],
    recommendedEntities: [
      { key: "shipments", label: "Shipments", coreFields: ["reference", "origin", "destination", "carrier", "status"] },
      { key: "carriers", label: "Carriers", coreFields: ["name", "lane", "on_time_pct", "status"] },
      { key: "exceptions", label: "Exceptions", coreFields: ["shipment_ref", "reason", "owner", "resolved"] },
    ],
    onboardingMilestones: ["Import active lanes and carriers", "Track first live shipment exceptions", "Export weekly on-time scorecard"],
    benchmarks: {
      targetLtvCacRatio: 3.8,
      maxMonthlyChurnPct: 2.5,
      targetGrossMarginPct: 76,
      maxPaybackMonths: 7,
      typicalTrialDays: 14,
      suggestedStarterPriceUsd: 79,
      suggestedProPriceUsd: 249,
    },
    agentGuidance: {
      ceo: "Frame savings in detention penalties avoided and dispatcher hours recovered.",
      research: "Examine TMS usability gaps for mid-market brokers and regional carriers.",
      outreach: "Speak directly to lane visibility and automated check-call reduction.",
      ads: "Highlight instant shipment exception boards without 6-month TMS rollouts.",
      engineer: "Support lane filtering, printable manifests, exception alerts, and webhook feeds.",
    },
  },
];

export interface VerticalClassification {
  blueprint: VerticalBlueprint;
  confidence: number;
  matchedKeywords: string[];
  runnerUp?: { id: VerticalId; name: string; score: number };
}

/** Classify a Nightshift company into the best-matching industry vertical blueprint. */
export function classifyCompanyVertical(
  company: Pick<Company, "name" | "idea" | "description" | "targetCustomer">,
): VerticalClassification {
  const haystack = `${company.name} ${company.idea} ${company.description} ${company.targetCustomer}`.toLowerCase();

  const scored = VERTICAL_BLUEPRINTS.map((bp) => {
    const matched = bp.keywords.filter((kw) => haystack.includes(kw));
    const score = matched.reduce((sum, kw) => sum + (kw.includes(" ") ? 2 : 1), 0);
    return { bp, matched, score };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0]!;
  const second = scored[1];
  const fallback = VERTICAL_BLUEPRINTS[0]!;

  if (top.score === 0) {
    return {
      blueprint: fallback,
      confidence: 0.35,
      matchedKeywords: [],
    };
  }

  const confidence = Math.min(0.98, Number((0.45 + top.score * 0.1).toFixed(2)));
  return {
    blueprint: top.bp,
    confidence,
    matchedKeywords: top.matched,
    runnerUp: second && second.score > 0 ? { id: second.bp.id, name: second.bp.name, score: second.score } : undefined,
  };
}

export function getVerticalById(id: VerticalId): VerticalBlueprint {
  return VERTICAL_BLUEPRINTS.find((v) => v.id === id) ?? VERTICAL_BLUEPRINTS[0]!;
}
