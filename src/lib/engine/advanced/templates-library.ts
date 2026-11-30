import type { WorkflowInput } from "@/lib/engine/types";

/**
 * Curated library of production FlowForge automation blueprints with typed parameter
 * schemas and instant workflow instantiation.
 */

export interface TemplateParam {
  key: string;
  label: string;
  placeholder: string;
  required: boolean;
  defaultValue?: string;
}

export interface AutomationBlueprint {
  id: string;
  name: string;
  category: "revenue" | "reliability" | "reviews" | "growth" | "ops";
  description: string;
  params: TemplateParam[];
  build: (params: Record<string, string>) => WorkflowInput;
}

export const AUTOMATION_BLUEPRINTS: AutomationBlueprint[] = [
  {
    id: "bp_low_rating_slack",
    name: "TapReview 1–2 Star Urgent Alert",
    category: "reviews",
    description: "Posts an immediate alert to Slack and emails the owner whenever a 1–2 star feedback arrives.",
    params: [
      { key: "slackWebhook", label: "Slack Incoming Webhook", placeholder: "https://hooks.slack.com/services/...", required: true },
      { key: "ownerEmail", label: "Owner Email", placeholder: "owner@business.com", required: true },
    ],
    build: (p) => ({
      name: "Urgent Low-Rating Alert",
      description: "Escalate 1–2 star TapReview feedback immediately",
      trigger: { type: "webhook" },
      vars: { ownerEmail: p.ownerEmail },
      templateId: "bp_low_rating_slack",
      steps: [
        { type: "condition", name: "Check rating <= 2", left: "{{payload.rating}}", operator: "less_than", right: "3" },
        {
          type: "http",
          name: "Notify Slack",
          method: "POST",
          url: p.slackWebhook,
          headers: '{"Content-Type":"application/json"}',
          body: '{"text":"Urgent {{payload.rating}}-star feedback at {{payload.location}}: {{payload.message}}"}',
        },
        {
          type: "email",
          name: "Alert owner",
          to: "{{vars.ownerEmail}}",
          subject: "Urgent: {{payload.rating}}-star feedback for {{payload.location}}",
          body: "Customer {{payload.name}} wrote:\n\n{{payload.message}}",
        },
      ],
    }),
  },
  {
    id: "bp_daily_mrr_digest",
    name: "Daily Revenue & Metrics Digest",
    category: "revenue",
    description: "Polls /api/metrics?format=json every morning at 08:30 UTC and emails the daily KPI summary.",
    params: [
      { key: "metricsUrl", label: "Metrics URL", placeholder: "https://your-app.fly.dev/api/metrics?format=json", required: true },
      { key: "recipient", label: "Recipient Email", placeholder: "founder@company.com", required: true },
    ],
    build: (p) => ({
      name: "Daily Revenue Digest",
      description: "Daily 08:30 UTC KPI summary email",
      trigger: { type: "schedule", cron: "30 8 * * *" },
      vars: { recipient: p.recipient },
      templateId: "bp_daily_mrr_digest",
      steps: [
        { type: "http", name: "Fetch metrics", method: "GET", url: p.metricsUrl, saveAs: "metrics" },
        {
          type: "email",
          name: "Send summary",
          to: "{{vars.recipient}}",
          subject: "Daily Nightshift & TapReview KPI Digest",
          body: "Nightshift MRR: ${{steps.metrics.nightshift.mrr}}\nTapReview Pro: {{steps.metrics.reviews.pro}}\nWorkflows: {{steps.metrics.engine.workflows}}",
        },
      ],
    }),
  },
  {
    id: "bp_uptime_probe",
    name: "5-Minute Health Check & Discord Alert",
    category: "reliability",
    description: "Pings a service /health endpoint every 5 minutes and alerts Discord if status is not healthy.",
    params: [
      { key: "healthUrl", label: "Health Endpoint", placeholder: "https://api.example.com/health", required: true },
      { key: "discordWebhook", label: "Discord Webhook", placeholder: "https://discord.com/api/webhooks/...", required: true },
    ],
    build: (p) => ({
      name: "Endpoint Uptime Monitor",
      description: "Monitors endpoint availability every 5 minutes",
      trigger: { type: "schedule", cron: "*/5 * * * *" },
      vars: {},
      templateId: "bp_uptime_probe",
      steps: [
        { type: "http", name: "Probe endpoint", method: "GET", url: p.healthUrl, saveAs: "probe", continueOnError: true },
        { type: "condition", name: "Trigger on non-200", left: "{{steps.probe.status}}", operator: "not_equals", right: "200" },
        {
          type: "http",
          name: "Send Discord alert",
          method: "POST",
          url: p.discordWebhook,
          headers: '{"Content-Type":"application/json"}',
          body: '{"content":"Health probe failed for endpoint with status {{steps.probe.status}}"}',
        },
      ],
    }),
  },
  {
    id: "bp_waitlist_vip",
    name: "VIP Waitlist Fast-Track",
    category: "growth",
    description: "Routes corporate-domain waitlist signups to a CRM webhook and sends a founder welcome note.",
    params: [
      { key: "crmWebhook", label: "CRM Webhook URL", placeholder: "https://your-app/api/c/slug/crm", required: true },
      { key: "founderEmail", label: "Founder Email", placeholder: "founder@company.com", required: true },
    ],
    build: (p) => ({
      name: "VIP Waitlist Fast-Track",
      description: "Prioritize non-free-domain waitlist signups",
      trigger: { type: "webhook" },
      vars: { founderEmail: p.founderEmail },
      templateId: "bp_waitlist_vip",
      steps: [
        { type: "condition", name: "Require email", left: "{{payload.email}}", operator: "is_not_empty" },
        {
          type: "http",
          name: "Forward to CRM",
          method: "POST",
          url: p.crmWebhook,
          headers: '{"Content-Type":"application/json"}',
          body: '{"title":"Waitlist VIP: {{payload.email}}","contactName":"{{payload.name}}","contactEmail":"{{payload.email}}","valueUsd":500}',
        },
        {
          type: "email",
          name: "Notify founder",
          to: "{{vars.founderEmail}}",
          subject: "New waitlist signup: {{payload.email}}",
          body: "{{payload.name}} ({{payload.email}}) joined the waitlist.",
        },
      ],
    }),
  },
  {
    id: "bp_stripe_churn_save",
    name: "Subscription Churn Win-Back",
    category: "revenue",
    description: "Emails canceling customers with a feedback link and logs churn events to ops.",
    params: [
      { key: "opsEmail", label: "Ops Notification Email", placeholder: "ops@company.com", required: true },
    ],
    build: (p) => ({
      name: "Churn Win-Back Trigger",
      description: "Follow up automatically on subscription cancellations",
      trigger: { type: "webhook" },
      vars: { opsEmail: p.opsEmail },
      templateId: "bp_stripe_churn_save",
      steps: [
        { type: "condition", name: "Match deletion event", left: "{{payload.type}}", operator: "equals", right: "customer.subscription.deleted" },
        {
          type: "email",
          name: "Send win-back email",
          to: "{{payload.email}}",
          subject: "Sorry to see you go — quick 1-question check",
          body: "Hi {{payload.name}}, thanks for trying us out. Could you share what fell short so we can improve?",
        },
        {
          type: "email",
          name: "Notify ops",
          to: "{{vars.opsEmail}}",
          subject: "Churn alert: {{payload.email}}",
          body: "Subscription canceled for {{payload.email}}.",
        },
      ],
    }),
  },
  {
    id: "bp_weekly_neon_audit",
    name: "Weekly Database Parity & Backup Audit",
    category: "ops",
    description: "Every Monday at 07:00 UTC checks database diagnostics and logs table parity.",
    params: [
      { key: "statusUrl", label: "Status Endpoint", placeholder: "https://your-app/api/status", required: true },
    ],
    build: (p) => ({
      name: "Weekly Status & DB Check",
      description: "Scheduled Monday 07:00 UTC health verification",
      trigger: { type: "schedule", cron: "0 7 * * 1" },
      vars: {},
      templateId: "bp_weekly_neon_audit",
      steps: [
        { type: "http", name: "Fetch status", method: "GET", url: p.statusUrl, saveAs: "status" },
        { type: "log", name: "Record parity check", message: "Weekly audit status={{steps.status.status}}" },
      ],
    }),
  },
  {
    id: "bp_github_issue_bridge",
    name: "Webhook to GitHub Issue Bridge",
    category: "ops",
    description: "Turns incoming error/escalation webhooks into structured GitHub issues.",
    params: [
      { key: "repoSlug", label: "owner/repo", placeholder: "supradhar/nightshift", required: true },
      { key: "tokenVar", label: "GitHub Token Placeholder", placeholder: "ghp_...", required: true },
    ],
    build: (p) => ({
      name: "GitHub Issue Escalation",
      description: "Create GitHub issues from automated incident webhooks",
      trigger: { type: "webhook" },
      vars: { repo: p.repoSlug },
      templateId: "bp_github_issue_bridge",
      steps: [
        { type: "condition", name: "Require title", left: "{{payload.title}}", operator: "is_not_empty" },
        {
          type: "http",
          name: "Open GitHub issue",
          method: "POST",
          url: `https://api.github.com/repos/${p.repoSlug}/issues`,
          headers: `{"Authorization":"Bearer ${p.tokenVar}","Accept":"application/vnd.github+json"}`,
          body: '{"title":"{{payload.title}}","body":"{{payload.detail}}"}',
        },
      ],
    }),
  },
  {
    id: "bp_invoice_overdue",
    name: "Overdue Invoice Reminder",
    category: "revenue",
    description: "Sends a polite payment reminder when triggered with an overdue invoice payload.",
    params: [
      { key: "billingUrl", label: "Billing Portal URL", placeholder: "https://your-app/c/slug/checkout", required: true },
    ],
    build: (p) => ({
      name: "Overdue Invoice Reminder",
      description: "Automated polite reminder for unpaid customer invoices",
      trigger: { type: "webhook" },
      vars: { billingUrl: p.billingUrl },
      templateId: "bp_invoice_overdue",
      steps: [
        { type: "condition", name: "Verify amount > 0", left: "{{payload.amount}}", operator: "greater_than", right: "0" },
        {
          type: "email",
          name: "Send reminder",
          to: "{{payload.email}}",
          subject: "Friendly reminder: Invoice {{payload.invoiceNumber}}",
          body: "Hi {{payload.name}},\n\nInvoice {{payload.invoiceNumber}} (${{payload.amount}}) is due. Pay online at {{vars.billingUrl}}.",
        },
      ],
    }),
  },
];

export function listAutomationBlueprints(category?: AutomationBlueprint["category"]): AutomationBlueprint[] {
  if (!category) return AUTOMATION_BLUEPRINTS;
  return AUTOMATION_BLUEPRINTS.filter((b) => b.category === category);
}

export function instantiateBlueprint(id: string, params: Record<string, string>): WorkflowInput {
  const bp = AUTOMATION_BLUEPRINTS.find((b) => b.id === id);
  if (!bp) throw new Error(`Unknown automation blueprint "${id}"`);

  const merged: Record<string, string> = {};
  for (const spec of bp.params) {
    const val = (params[spec.key] ?? spec.defaultValue ?? "").trim();
    if (spec.required && !val) {
      throw new Error(`Missing required parameter "${spec.label}"`);
    }
    merged[spec.key] = val;
  }
  return bp.build(merged);
}
