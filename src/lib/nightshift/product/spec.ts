import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct, ProductRecord, ProductSpec, SpecEntity, SpecFieldType } from "./types";
import { productStore } from "./store";

function now() {
  return new Date().toISOString();
}

function rec(fields: Record<string, string>): ProductRecord {
  const ts = now();
  return { id: newId(), fields, createdAt: ts, updatedAt: ts };
}

function floristSpec(name: string): ProductSpec {
  return {
    version: 1,
    productTitle: "Weekly route planner",
    oneLiner: `${name} batches florist deliveries by neighborhood, prints a driver sheet, and keeps a 30-minute window on every stop.`,
    entities: [
      {
        key: "stops",
        singular: "stop",
        plural: "stops",
        titleField: "shop",
        statusField: "status",
        filterField: "day",
        printable: true,
        fields: [
          { key: "shop", label: "Shop", type: "text", required: true },
          { key: "address", label: "Address", type: "text" },
          { key: "neighborhood", label: "Neighborhood", type: "text" },
          { key: "day", label: "Day", type: "select", options: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
          { key: "window", label: "Window", type: "text" },
          { key: "stems", label: "Order", type: "text" },
          { key: "status", label: "Status", type: "select", options: ["planned", "out", "delivered"] },
        ],
      },
      {
        key: "drivers",
        singular: "driver",
        plural: "drivers",
        titleField: "name",
        filterField: "van",
        fields: [
          { key: "name", label: "Name", type: "text", required: true },
          { key: "van", label: "Van", type: "text" },
          { key: "phone", label: "Phone", type: "text" },
          { key: "area", label: "Area", type: "text" },
        ],
      },
      {
        key: "routes",
        singular: "route",
        plural: "routes",
        titleField: "name",
        statusField: "status",
        filterField: "day",
        printable: true,
        fields: [
          { key: "name", label: "Route", type: "text", required: true },
          { key: "day", label: "Day", type: "select", options: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
          { key: "driver", label: "Driver", type: "text" },
          { key: "neighborhood", label: "Neighborhood", type: "text" },
          { key: "status", label: "Status", type: "select", options: ["draft", "ready", "running", "done"] },
        ],
      },
    ],
  };
}

function incidentSpec(name: string): ProductSpec {
  return {
    version: 1,
    productTitle: "Incident health dashboard",
    oneLiner: `${name} is the protected incident board: services, severity, and a live stream you can filter.`,
    entities: [
      {
        key: "incidents",
        singular: "incident",
        plural: "incidents",
        titleField: "title",
        statusField: "status",
        filterField: "severity",
        fields: [
          { key: "title", label: "Incident", type: "text", required: true },
          { key: "service", label: "Service", type: "text" },
          { key: "severity", label: "Severity", type: "select", options: ["critical", "warning", "healthy"] },
          { key: "status", label: "Status", type: "select", options: ["open", "investigating", "resolved"] },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
      {
        key: "services",
        singular: "service",
        plural: "services",
        titleField: "name",
        statusField: "status",
        filterField: "status",
        fields: [
          { key: "name", label: "Service", type: "text", required: true },
          { key: "status", label: "Health", type: "select", options: ["healthy", "degraded", "down"] },
          { key: "owner", label: "Owner", type: "text" },
          { key: "lastCheck", label: "Last check", type: "text" },
        ],
      },
    ],
  };
}

function inboxSpec(name: string): ProductSpec {
  return {
    version: 1,
    productTitle: "Support inbox",
    oneLiner: `${name} keeps customer mail, waitlist questions and replies in one queue.`,
    entities: [
      {
        key: "messages",
        singular: "message",
        plural: "messages",
        titleField: "subject",
        statusField: "status",
        filterField: "queue",
        fields: [
          { key: "subject", label: "Subject", type: "text", required: true },
          { key: "from", label: "From", type: "text" },
          { key: "queue", label: "Queue", type: "select", options: ["waitlist", "support", "billing"] },
          { key: "status", label: "Status", type: "select", options: ["open", "waiting", "handled"] },
          { key: "body", label: "Body", type: "textarea" },
        ],
      },
    ],
  };
}

function chatbotSpec(name: string): ProductSpec {
  return {
    version: 1,
    productTitle: "AI chatbot",
    oneLiner: `${name} answers from a knowledge base and keeps every thread in one place.`,
    entities: [
      {
        key: "threads",
        singular: "thread",
        plural: "threads",
        titleField: "subject",
        statusField: "status",
        filterField: "channel",
        fields: [
          { key: "subject", label: "Subject", type: "text", required: true },
          { key: "channel", label: "Channel", type: "select", options: ["web", "email", "api"] },
          { key: "status", label: "Status", type: "select", options: ["open", "waiting", "resolved"] },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
      {
        key: "articles",
        singular: "article",
        plural: "articles",
        titleField: "title",
        filterField: "topic",
        fields: [
          { key: "title", label: "Title", type: "text", required: true },
          { key: "topic", label: "Topic", type: "text" },
          { key: "body", label: "Body", type: "textarea" },
        ],
      },
    ],
  };
}

function agentPlatformSpec(name: string): ProductSpec {
  return {
    version: 1,
    productTitle: "AI agent platform",
    oneLiner: `${name} is a console for named agents, tools and runs — not a generic todo list.`,
    entities: [
      {
        key: "playbooks",
        singular: "playbook",
        plural: "playbooks",
        titleField: "name",
        statusField: "status",
        filterField: "status",
        fields: [
          { key: "name", label: "Playbook", type: "text", required: true },
          { key: "status", label: "Status", type: "select", options: ["draft", "live", "paused"] },
          { key: "trigger", label: "Trigger", type: "text" },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
      {
        key: "tools",
        singular: "tool",
        plural: "tools",
        titleField: "name",
        statusField: "status",
        fields: [
          { key: "name", label: "Tool", type: "text", required: true },
          { key: "kind", label: "Kind", type: "select", options: ["search", "http", "email", "data"] },
          { key: "status", label: "Status", type: "select", options: ["ready", "needs_you"] },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
      {
        key: "runs",
        singular: "run",
        plural: "runs",
        titleField: "title",
        statusField: "status",
        filterField: "status",
        fields: [
          { key: "title", label: "Run", type: "text", required: true },
          { key: "playbook", label: "Playbook", type: "text" },
          { key: "status", label: "Status", type: "select", options: ["queued", "running", "done", "failed"] },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
    ],
  };
}

function genericSpec(name: string, idea: string): ProductSpec {
  return {
    version: 1,
    productTitle: `${name} dashboard`,
    oneLiner: idea.slice(0, 180),
    entities: [
      {
        key: "jobs",
        singular: "job",
        plural: "jobs",
        titleField: "title",
        statusField: "status",
        filterField: "tag",
        fields: [
          { key: "title", label: "Job", type: "text", required: true },
          { key: "who", label: "For", type: "text" },
          { key: "tag", label: "Tag", type: "text" },
          { key: "status", label: "Status", type: "select", options: ["open", "doing", "done"] },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
      {
        key: "customers",
        singular: "account",
        plural: "accounts",
        titleField: "name",
        fields: [
          { key: "name", label: "Name", type: "text", required: true },
          { key: "email", label: "Email", type: "text" },
          { key: "plan", label: "Plan", type: "text" },
          { key: "notes", label: "Notes", type: "textarea" },
        ],
      },
    ],
  };
}

export function inferSpec(company: Pick<Company, "name" | "idea">): ProductSpec {
  const t = `${company.idea} ${company.name}`.toLowerCase();
  if (/\b(ai agents?|agent platform|multi-?agent|autonomous agents?|orchestrat|agent builder|agentic)\b/.test(t)) {
    return agentPlatformSpec(company.name);
  }
  if (/\b(chatbots?|chat bot|assistant|copilot|conversational ai|support chat)\b/.test(t)) {
    return chatbotSpec(company.name);
  }
  if (/\b(incidents?|sre|uptime|on-?call|pager|reliability|observab|outage|health check|service health)\b/.test(t)) {
    return incidentSpec(company.name);
  }
  if (/\b(florists?|flowers?|floristry|route|delivery|stops?|driver|courier)\b/.test(t)) {
    return floristSpec(company.name);
  }
  if (/\b(inbox|email|support|ticket|helpdesk|mailbox)\b/.test(t)) {
    return inboxSpec(company.name);
  }
  return genericSpec(company.name, company.idea);
}

export function seedTables(spec: ProductSpec, name: string): Record<string, ProductRecord[]> {
  if (spec.entities.some((e) => e.key === "stops")) {
    return {
      stops: [
        rec({ shop: "Bloom & Branch", address: "14 Pine St", neighborhood: "Eastside", day: "Tue", window: "8:00–9:00", stems: "12 mixed stems", status: "planned" }),
        rec({ shop: "The Holloway", address: "88 River Rd", neighborhood: "Downtown", day: "Wed", window: "Noon", stems: "Rehearsal centerpieces", status: "planned" }),
        rec({ shop: "Oak Street cafe", address: "2 Oak St", neighborhood: "West", day: "Fri", window: "7:00", stems: "Weekly standing order", status: "delivered" }),
      ],
      drivers: [
        rec({ name: "Sam Ortega", van: "Van 1", phone: "555-0142", area: "Eastside + Downtown" }),
        rec({ name: "Priya Shah", van: "Van 2", phone: "555-0198", area: "West" }),
      ],
      routes: [
        rec({ name: "Tuesday east loop", day: "Tue", driver: "Sam Ortega", neighborhood: "Eastside", status: "ready" }),
        rec({ name: "Friday standing", day: "Fri", driver: "Priya Shah", neighborhood: "West", status: "done" }),
      ],
    };
  }
  if (spec.entities.some((e) => e.key === "incidents")) {
    return {
      incidents: [
        rec({ title: "api-gateway 5xx spike", service: "api-gateway", severity: "critical", status: "open", notes: "Error rate 4.8% for 6 minutes." }),
        rec({ title: "worker-queue lag", service: "workers", severity: "warning", status: "investigating", notes: "Oldest job 11 minutes." }),
        rec({ title: "billing-webhooks", service: "billing", severity: "healthy", status: "resolved", notes: "All green for 14 hours." }),
      ],
      services: [
        rec({ name: "api-gateway", status: "degraded", owner: "Platform", lastCheck: "2 min ago" }),
        rec({ name: "workers", status: "degraded", owner: "Platform", lastCheck: "2 min ago" }),
        rec({ name: "billing", status: "healthy", owner: "Payments", lastCheck: "1 min ago" }),
      ],
    };
  }
  if (spec.entities.some((e) => e.key === "messages")) {
    return {
      messages: [
        rec({ subject: "Waitlist: pricing question", from: "Maya", queue: "waitlist", status: "open", body: "Is the monthly plan billed in advance?" }),
        rec({ subject: "Onboarding hiccup", from: "Jordan", queue: "support", status: "open", body: "Cannot find the morning summary email." }),
      ],
    };
  }
  if (spec.entities.some((e) => e.key === "playbooks")) {
    return {
      playbooks: [
        rec({ name: "Triage inbound", status: "live", trigger: "new message", notes: "Route to Researcher or Operator." }),
        rec({ name: "Weekly digest", status: "draft", trigger: "Monday 08:00", notes: "Summarise runs for the founder." }),
      ],
      tools: [
        rec({ name: "Knowledge search", kind: "search", status: "ready", notes: "Built-in." }),
        rec({ name: "Outbound email", kind: "email", status: "needs_you", notes: "Connect Resend in Nightshift settings." }),
      ],
      runs: [rec({ title: "First dry run", playbook: "Triage inbound", status: "done", notes: "Seeded so the console is not empty." })],
    };
  }
  if (spec.entities.some((e) => e.key === "threads")) {
    return {
      threads: [
        rec({ subject: "How do I get started?", channel: "web", status: "open", notes: "Waitlist joiner." }),
        rec({ subject: "Pricing", channel: "email", status: "resolved", notes: "Monthly plan answered." }),
      ],
      articles: [
        rec({ title: `What ${name} does`, topic: "product", body: "Replace with your real help article." }),
        rec({ title: "Pricing", topic: "billing", body: "Simple monthly plan. No seat tax." }),
      ],
    };
  }
  return {
    jobs: [
      rec({ title: `First job for ${name}`, who: "Founder", tag: "now", status: "open", notes: "Replace this sample with real work." }),
      rec({ title: "Follow up after first delivery", who: "First customer", tag: "this week", status: "open", notes: "" }),
    ],
    customers: [rec({ name: "Founding account", email: "", plan: "Monthly", notes: "Seeded so the product is not empty." })],
  };
}

export function parseSpecJson(text: string, fallback: ProductSpec): ProductSpec {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fence ? fence[1] : text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return fallback;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<ProductSpec>;
    const entities = (parsed.entities ?? [])
      .filter((e) => e && typeof e.key === "string" && Array.isArray(e.fields) && e.fields.length)
      .slice(0, 5)
      .map((e) => ({
        key: String(e.key)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .slice(0, 24) || "items",
        singular: String(e.singular || e.key).slice(0, 40),
        plural: String(e.plural || e.key).slice(0, 40),
        titleField: String(e.titleField || e.fields[0]?.key || "title"),
        statusField: e.statusField ? String(e.statusField) : undefined,
        filterField: e.filterField ? String(e.filterField) : undefined,
        printable: Boolean(e.printable),
        fields: e.fields.slice(0, 8).map((f) => {
          const type: SpecFieldType = f.type === "textarea" || f.type === "select" || f.type === "date" ? f.type : "text";
          return {
            key: String(f.key)
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "_")
              .slice(0, 24),
            label: String(f.label || f.key).slice(0, 40),
            type,
            options: Array.isArray(f.options) ? f.options.map(String).slice(0, 12) : undefined,
            required: Boolean(f.required),
          };
        }),
      }));
    if (!entities.length) return fallback;
    return {
      version: 1,
      productTitle: String(parsed.productTitle || fallback.productTitle).slice(0, 80),
      oneLiner: String(parsed.oneLiner || fallback.oneLiner).slice(0, 240),
      entities,
    };
  } catch {
    return fallback;
  }
}

function migrateWorkItems(product: CompanyProduct, spec: ProductSpec) {
  const first = spec.entities[0];
  if (!first || product.tables[first.key]?.length) return;
  if (!product.workItems?.length) return;
  const titleKey = first.titleField;
  const statusKey = first.statusField;
  const filterKey = first.filterField;
  const detailKey = first.fields.find((f) => f.type === "textarea")?.key ?? first.fields[1]?.key;
  product.tables[first.key] = product.workItems.map((w) =>
    rec({
      [titleKey]: w.title,
      ...(detailKey ? { [detailKey]: w.detail } : {}),
      ...(statusKey ? { [statusKey]: w.status === "done" ? (first.fields.find((f) => f.key === statusKey)?.options?.slice(-1)[0] ?? "done") : (first.fields.find((f) => f.key === statusKey)?.options?.[0] ?? "open") } : {}),
      ...(filterKey && w.label ? { [filterKey]: w.label } : {}),
    }),
  );
}

export async function ensureProductSpec(company: Pick<Company, "id" | "slug" | "name" | "idea">, spec?: ProductSpec) {
  const next = spec ?? inferSpec(company);
  await productStore.update(company.slug, (p) => {
    p.spec = spec ?? (p.spec?.entities?.length ? p.spec : next);
    p.tables ??= {};
    migrateWorkItems(p, p.spec!);
    const seed = seedTables(p.spec!, company.name);
    for (const entity of p.spec!.entities) {
      p.tables[entity.key] ??= [];
      if (!p.tables[entity.key].length && seed[entity.key]) p.tables[entity.key] = seed[entity.key];
    }
  });
}

export function entityByKey(spec: ProductSpec, key: string): SpecEntity | undefined {
  return spec.entities.find((e) => e.key === key);
}

export function recordTitle(entity: SpecEntity, row: ProductRecord) {
  return row.fields[entity.titleField] || row.id.slice(0, 8);
}

export async function addRecord(slug: string, entity: string, fields: Record<string, string>): Promise<ProductRecord | { error: string }> {
  const title = Object.values(fields).find((v) => v.trim())?.trim();
  if (!title) return { error: "Fill in at least a name." };
  const ts = now();
  return productStore.update(slug, (p) => {
    const row: ProductRecord = { id: newId(), fields, createdAt: ts, updatedAt: ts };
    p.tables[entity] ??= [];
    p.tables[entity].unshift(row);
    p.events.unshift({ id: newId(), kind: "record_added", detail: `${entity}: ${title}`, createdAt: ts });
    return row;
  });
}

export async function updateRecord(slug: string, entity: string, id: string, fields: Record<string, string>) {
  return productStore.update(slug, (p) => {
    const row = (p.tables[entity] ?? []).find((r) => r.id === id);
    if (!row) return undefined;
    row.fields = { ...row.fields, ...fields };
    row.updatedAt = now();
    return row;
  });
}

export async function removeRecord(slug: string, entity: string, id: string) {
  return productStore.update(slug, (p) => {
    const before = p.tables[entity]?.length ?? 0;
    p.tables[entity] = (p.tables[entity] ?? []).filter((r) => r.id !== id);
    return (p.tables[entity]?.length ?? 0) < before;
  });
}

export function specPrompt(company: Pick<Company, "name" | "idea" | "targetCustomer" | "slug">) {
  return `Design the working software for ${company.name}.
Idea: ${company.idea.slice(0, 1500)}
Customer: ${company.targetCustomer || "the people this is for"}

Return ONLY JSON (no markdown) with this shape:
{"productTitle":"...","oneLiner":"...","entities":[{"key":"stops","singular":"stop","plural":"stops","titleField":"shop","statusField":"status","filterField":"day","printable":true,"fields":[{"key":"shop","label":"Shop","type":"text","required":true},{"key":"status","label":"Status","type":"select","options":["planned","out","delivered"]}]}]}

Rules: 2-4 entities that ARE the product (not a generic todo list). Field types: text, textarea, select, date. Include a status field where work moves. Set printable true on anything a driver or operator would print. The live app will be /c/${company.slug}/app.`;
}
