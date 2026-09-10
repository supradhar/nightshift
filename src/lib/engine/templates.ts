import type { Step, Trigger } from "./types";

export interface WorkflowTemplate {
  id: string;
  name: string;
  tagline: string;
  category: "Revenue" | "Retention" | "Operations";
  /** Who pays for this and roughly what to charge. */
  sellTo: string;
  priceHint: string;
  description: string;
  trigger: Trigger;
  steps: Step[];
  vars: Record<string, string>;
  /** Example webhook payload shown in the UI and used for test runs. */
  samplePayload?: Record<string, unknown>;
}

export const templates: WorkflowTemplate[] = [
  {
    id: "lead-followup",
    name: "Instant lead follow-up",
    tagline: "Reply to every new enquiry in under a minute, 24/7.",
    category: "Revenue",
    sellTo: "Local service businesses: plumbers, dentists, gyms, cleaners, agencies.",
    priceHint: "$99–199 / month per business",
    description:
      "Point the business's website form, Typeform or Google Form webhook at this workflow. Every new lead gets a personal reply immediately and the owner gets a notification with the details. Businesses that respond within 5 minutes convert leads at several times the rate of those that reply the next day — this is the single easiest automation to sell.",
    trigger: { type: "webhook" },
    vars: {
      business_name: "Northside Plumbing",
      owner_email: "owner@example.com",
      booking_link: "https://calendly.com/example/15min",
    },
    steps: [
      {
        type: "condition",
        name: "Has an email address",
        left: "{{payload.email}}",
        operator: "is_not_empty",
      },
      {
        type: "email",
        name: "Reply to the lead",
        to: "{{payload.email}}",
        subject: "Thanks for reaching out to {{vars.business_name}}",
        body: "Hi {{payload.name}},\n\nThanks for getting in touch — we received your message:\n\n\"{{payload.message}}\"\n\nWe'll call you shortly. If you'd rather pick a time yourself, grab a slot here: {{vars.booking_link}}\n\n— The {{vars.business_name}} team",
      },
      {
        type: "email",
        name: "Notify the owner",
        to: "{{vars.owner_email}}",
        subject: "New lead: {{payload.name}}",
        body: "New enquiry received {{now}}\n\nName: {{payload.name}}\nEmail: {{payload.email}}\nPhone: {{payload.phone}}\n\nMessage:\n{{payload.message}}",
      },
    ],
    samplePayload: {
      name: "Jordan Lee",
      email: "jordan@example.com",
      phone: "+1 555 0100",
      message: "Hi, my kitchen tap is leaking. Can someone come out this week?",
    },
  },
  {
    id: "invoice-chaser",
    name: "Overdue invoice chaser",
    tagline: "Politely chase late payments without anyone lifting a finger.",
    category: "Revenue",
    sellTo: "Freelancers, agencies, trades, bookkeepers managing many clients.",
    priceHint: "$49–99 / month, or $299 one-off setup",
    description:
      "Trigger from your invoicing tool's webhook (Stripe, Wave, Invoice Ninja, a spreadsheet script) or post to it from a daily script. Checks that the invoice is actually overdue, then sends a firm-but-friendly reminder and logs it. Getting paid two weeks earlier is worth far more than the fee to any small business.",
    trigger: { type: "webhook" },
    vars: {
      business_name: "Studio Grey",
      payment_link: "https://pay.example.com",
    },
    steps: [
      {
        type: "condition",
        name: "Only chase if overdue",
        left: "{{payload.days_overdue}}",
        operator: "greater_than",
        right: "0",
      },
      {
        type: "email",
        name: "Send reminder",
        to: "{{payload.client_email}}",
        subject: "Reminder: invoice {{payload.invoice_number}} is {{payload.days_overdue}} days overdue",
        body: "Hi {{payload.client_name}},\n\nJust a quick note that invoice {{payload.invoice_number}} for {{payload.amount}} was due on {{payload.due_date}} and is now {{payload.days_overdue}} days overdue.\n\nYou can pay online here: {{vars.payment_link}}\n\nIf it's already on its way, thank you — please ignore this message.\n\nBest,\n{{vars.business_name}}",
      },
      {
        type: "log",
        name: "Record",
        message: "Chased {{payload.client_name}} for {{payload.amount}} ({{payload.invoice_number}})",
      },
    ],
    samplePayload: {
      client_name: "Acme Ltd",
      client_email: "accounts@acme.example",
      invoice_number: "INV-1042",
      amount: "$1,200.00",
      due_date: "2026-08-28",
      days_overdue: 13,
    },
  },
  {
    id: "review-request",
    name: "Google review request",
    tagline: "Turn every finished job into a 5-star review.",
    category: "Retention",
    sellTo: "Any business that lives on Google Maps rankings: trades, salons, clinics, restaurants.",
    priceHint: "$79 / month per location",
    description:
      "Fire the webhook when a job or appointment is marked complete. The customer gets a short, personal thank-you with a direct link to leave a review. More reviews means higher local ranking, which means more leads — an easy story to sell.",
    trigger: { type: "webhook" },
    vars: {
      business_name: "Bright Smile Dental",
      review_link: "https://g.page/r/example/review",
    },
    steps: [
      {
        type: "condition",
        name: "Has customer email",
        left: "{{payload.customer_email}}",
        operator: "is_not_empty",
      },
      {
        type: "email",
        name: "Ask for a review",
        to: "{{payload.customer_email}}",
        subject: "How did we do, {{payload.customer_name}}?",
        body: "Hi {{payload.customer_name}},\n\nThanks for visiting {{vars.business_name}} today. If you have 30 seconds, a quick Google review would mean a lot to our small team:\n\n{{vars.review_link}}\n\nIf anything wasn't perfect, just reply to this email and we'll fix it.\n\nThank you!\n{{vars.business_name}}",
      },
    ],
    samplePayload: {
      customer_name: "Priya",
      customer_email: "priya@example.com",
      service: "Hygiene appointment",
    },
  },
  {
    id: "uptime-monitor",
    name: "Website down alert",
    tagline: "Know the moment a client's site goes offline.",
    category: "Operations",
    sellTo: "Web designers and agencies who maintain client sites; bundle into a care plan.",
    priceHint: "$29–49 / month per site (bundle 10 sites into a $299 care plan)",
    description:
      "Every five minutes this pings the site. If it fails or returns an error status, the owner gets an email immediately. Add it to every hosting or website-care package you sell as recurring revenue.",
    trigger: { type: "schedule", cron: "*/5 * * * *" },
    vars: {
      site_url: "https://example.com",
      alert_email: "you@example.com",
    },
    steps: [
      {
        type: "http",
        name: "Ping site",
        method: "GET",
        url: "{{vars.site_url}}",
        saveAs: "site",
        continueOnError: true,
      },
      {
        type: "condition",
        name: "Only alert on failure",
        left: "{{steps.site.ok}}",
        operator: "equals",
        right: "false",
      },
      {
        type: "email",
        name: "Alert",
        to: "{{vars.alert_email}}",
        subject: "ALERT: {{vars.site_url}} is down (status {{steps.site.status}})",
        body: "Checked at {{now}}\n\nURL: {{vars.site_url}}\nStatus: {{steps.site.status}}\nResponse time: {{steps.site.ms}}ms\n\nDetails:\n{{steps.site.data}}",
      },
    ],
  },
  {
    id: "daily-digest",
    name: "Daily KPI digest",
    tagline: "A morning email with the numbers that matter, pulled from any API.",
    category: "Operations",
    sellTo: "E-commerce owners, agencies reporting to clients, ops managers.",
    priceHint: "$49–149 / month depending on data sources",
    description:
      "Runs every weekday at 8am, fetches JSON from any endpoint (your own report, Shopify, a Google Sheet published as JSON, a Stripe report) and emails a formatted summary. Replaces the 'can you send me the numbers' message every morning.",
    trigger: { type: "schedule", cron: "0 8 * * 1-5" },
    vars: {
      report_url: "https://api.example.com/reports/daily",
      report_to: "owner@example.com",
    },
    steps: [
      {
        type: "http",
        name: "Fetch report",
        method: "GET",
        url: "{{vars.report_url}}",
        saveAs: "report",
      },
      {
        type: "email",
        name: "Send digest",
        to: "{{vars.report_to}}",
        subject: "Daily numbers for {{today}}",
        body: "Good morning,\n\nHere are today's numbers:\n\n{{steps.report.data}}\n\nHave a great day.",
      },
    ],
  },
];

export function getTemplate(id: string) {
  return templates.find((t) => t.id === id);
}
