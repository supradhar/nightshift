import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { WorkItem } from "./types";
import { productStore } from "./store";

export type WorkKind = "stops" | "messages" | "incidents" | "jobs";

export interface WorkCopy {
  kind: WorkKind;
  singular: string;
  plural: string;
  add: string;
  empty: string;
  titlePlaceholder: string;
  detailPlaceholder: string;
  titleLabel: string;
  detailLabel: string;
  labelLabel: string;
  labelPlaceholder: string;
  productTitle: string;
  productBlurb: string;
  openNoun: string;
  doneNoun: string;
}

export function workCopy(idea: string, name = ""): WorkCopy {
  const t = `${idea} ${name}`.toLowerCase();
  if (/\b(ai agents?|agent platform|multi-?agent|autonomous agents?|orchestrat|agent builder|agentic)\b/.test(t)) {
    return {
      kind: "jobs",
      singular: "run",
      plural: "runs",
      add: "Log a run",
      empty: "No runs in this view.",
      titlePlaceholder: "Playbook or request",
      detailPlaceholder: "What the agent should do",
      titleLabel: "Run",
      detailLabel: "Notes",
      labelLabel: "Status",
      labelPlaceholder: "queued",
      productTitle: "AI agent platform",
      productBlurb: "Playbooks, tools and runs — the live console, not a mock.",
      openNoun: "queued",
      doneNoun: "done",
    };
  }
  if (/\b(chatbots?|chat bot|assistant|copilot|conversational)\b/.test(t)) {
    return {
      kind: "jobs",
      singular: "thread",
      plural: "threads",
      add: "Add a thread",
      empty: "No threads in this view.",
      titlePlaceholder: "What they asked",
      detailPlaceholder: "Channel and status",
      titleLabel: "Subject",
      detailLabel: "Notes",
      labelLabel: "Channel",
      labelPlaceholder: "web",
      productTitle: "AI chatbot",
      productBlurb: "Threads and knowledge articles — the live product, not a mock.",
      openNoun: "open",
      doneNoun: "resolved",
    };
  }
  if (/\b(incident|sre|uptime|on-?call|pager|reliability|observab|outage|health check|service health)\b/.test(t)) {
    return {
      kind: "incidents",
      singular: "incident",
      plural: "incidents",
      add: "Log an incident",
      empty: "No incidents in this view. Log one, or switch filters.",
      titlePlaceholder: "Service or symptom",
      detailPlaceholder: "What broke, who is looking, next step",
      titleLabel: "Incident",
      detailLabel: "Notes",
      labelLabel: "Severity",
      labelPlaceholder: "critical, warning, healthy",
      productTitle: "Incident health dashboard",
      productBlurb: "Seeded incidents, service-health cards and severity filters — the live product, not a mock.",
      openNoun: "open",
      doneNoun: "resolved",
    };
  }
  if (/\b(florist|flower|floristry|route|delivery|stops?|driver|courier)\b/.test(t)) {
    return {
      kind: "stops",
      singular: "stop",
      plural: "stops",
      add: "Add a stop",
      empty: "No stops in this view. Add a delivery for this week.",
      titlePlaceholder: "Shop or customer",
      detailPlaceholder: "Address, window, notes",
      titleLabel: "Where",
      detailLabel: "Notes",
      labelLabel: "Day",
      labelPlaceholder: "Tue",
      productTitle: "Weekly route planner",
      productBlurb: "This week’s deliveries, windows and standing orders. Add a stop, mark it done, filter by day.",
      openNoun: "on the route",
      doneNoun: "delivered",
    };
  }
  if (/\b(inbox|email|support|ticket|helpdesk|mailbox)\b/.test(t)) {
    return {
      kind: "messages",
      singular: "message",
      plural: "messages",
      add: "Add a message",
      empty: "Inbox is empty in this view.",
      titlePlaceholder: "Who and what",
      detailPlaceholder: "What they asked, and the reply you owe",
      titleLabel: "Subject",
      detailLabel: "Body",
      labelLabel: "Queue",
      labelPlaceholder: "waitlist",
      productTitle: "Support inbox",
      productBlurb: "Customer notes, waitlist questions and replies in one board.",
      openNoun: "waiting",
      doneNoun: "handled",
    };
  }
  return {
    kind: "jobs",
    singular: "job",
    plural: "jobs",
    add: "Add a job",
    empty: "No jobs in this view. Add the first piece of work this product should track.",
    titlePlaceholder: "What needs doing",
    detailPlaceholder: "Who it is for, when, and any notes",
    titleLabel: "Job",
    detailLabel: "Notes",
    labelLabel: "Tag",
    labelPlaceholder: "this week",
    productTitle: `${name || "Product"} dashboard`,
    productBlurb: `The live board for ${name || "this company"}. Seeded so you can use it the minute it exists.`,
    openNoun: "open",
    doneNoun: "done",
  };
}

function now() {
  return new Date().toISOString();
}

function item(title: string, detail: string, status: WorkItem["status"] = "open", label?: string): WorkItem {
  const ts = now();
  return { id: newId(), title, detail, status, label, createdAt: ts, updatedAt: ts };
}

export function seedWorkItems(idea: string, name: string): WorkItem[] {
  const copy = workCopy(idea, name);
  if (copy.kind === "incidents") {
    return [
      item("api-gateway 5xx spike", "Error rate 4.8% for 6 minutes. Rollback candidate: gateway@1.18.", "open", "critical"),
      item("worker-queue lag", "Oldest job 11 minutes. Scale workers or pause non-critical jobs.", "open", "warning"),
      item("billing-webhooks", "All green for 14 hours. Last deploy 09:12.", "done", "healthy"),
    ];
  }
  if (copy.kind === "stops") {
    return [
      item("Bloom & Branch", "8:00–9:00 · 12 mixed stems, leave at the side door", "open", "Tue"),
      item("The Holloway", "Noon · rehearsal dinner centerpieces", "open", "Wed"),
      item("Oak Street cafe", "7:00 · weekly standing order", "done", "Fri"),
    ];
  }
  if (copy.kind === "messages") {
    return [
      item("Waitlist: pricing question", "From Maya — is the monthly plan billed in advance?", "open", "waitlist"),
      item("Onboarding hiccup", "Customer cannot find the morning summary email.", "open", "support"),
    ];
  }
  return [
    item(`First ${copy.singular} for ${name}`, `Replace this sample with real work. ${name} keeps a live list here.`, "open", "now"),
    item("Follow up after the first delivery", "Check that the customer got what they asked for.", "open", "this week"),
  ];
}

export async function seedWorkIfEmpty(company: Pick<Company, "slug" | "name" | "idea">) {
  await productStore.update(company.slug, (p) => {
    p.workItems ??= [];
    if (!p.workItems.length) {
      p.workItems = seedWorkItems(company.idea, company.name);
      p.events.unshift({
        id: newId(),
        kind: "work_seeded",
        detail: `Opened the ${workCopy(company.idea, company.name).productTitle}`,
        createdAt: now(),
      });
      return;
    }
    const seeds = seedWorkItems(company.idea, company.name);
    for (const row of p.workItems) {
      if (row.label) continue;
      const match = seeds.find((s) => s.title === row.title);
      if (match?.label) row.label = match.label;
    }
  });
}

export async function addWorkItem(
  slug: string,
  input: { title: string; detail?: string; label?: string },
): Promise<WorkItem | { error: string }> {
  const title = input.title.trim().slice(0, 120);
  if (!title) return { error: "Give it a name." };
  const detail = (input.detail ?? "").trim().slice(0, 800);
  const label = (input.label ?? "").trim().slice(0, 40) || undefined;
  const ts = now();
  return productStore.update(slug, (p) => {
    const row: WorkItem = { id: newId(), title, detail, status: "open", label, createdAt: ts, updatedAt: ts };
    p.workItems.unshift(row);
    p.events.unshift({ id: newId(), kind: "work_added", detail: title, createdAt: ts });
    return row;
  });
}

export async function setWorkStatus(slug: string, id: string, status: WorkItem["status"]): Promise<WorkItem | undefined> {
  return productStore.update(slug, (p) => {
    const row = p.workItems.find((w) => w.id === id);
    if (!row) return undefined;
    row.status = status;
    row.updatedAt = now();
    return row;
  });
}

export async function removeWorkItem(slug: string, id: string): Promise<boolean> {
  return productStore.update(slug, (p) => {
    const before = p.workItems.length;
    p.workItems = p.workItems.filter((w) => w.id !== id);
    return p.workItems.length < before;
  });
}
