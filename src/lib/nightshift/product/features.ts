import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { BuildTask, CompanyProduct, ProductFeatureId, SpecEntity } from "./types";
import { productStore } from "./store";

export interface FeatureDef {
  id: ProductFeatureId;
  title: (company: Pick<Company, "name" | "idea">, product: CompanyProduct) => string;
  detail: (company: Pick<Company, "name" | "idea">, product: CompanyProduct) => string;
}

function text(company: Pick<Company, "name" | "idea">) {
  return `${company.idea} ${company.name}`.toLowerCase();
}

export const MODULES: ProductFeatureId[] = [
  "chat",
  "agents",
  "knowledge",
  "search",
  "analytics",
  "calendar",
  "csv_export",
  "csv_import",
  "bulk",
  "assign",
  "cluster",
  "standing",
  "reminders",
  "load",
];

export const FEATURE_CATALOG: FeatureDef[] = [
  {
    id: "chat",
    title: (c) => `Ship an in-product chatbot for ${c.name}`,
    detail: () => "Customers and operators can ask the product questions; answers use the company idea and knowledge base.",
  },
  {
    id: "agents",
    title: () => "Ship an AI agent console",
    detail: () => "Named agents with instructions that can be run on demand and leave a result in the product.",
  },
  {
    id: "knowledge",
    title: () => "Ship a knowledge base",
    detail: () => "Articles the chatbot and agents read so answers stay specific to this company.",
  },
  {
    id: "search",
    title: () => "Add full-text search",
    detail: () => "Find any record without scanning the whole board.",
  },
  {
    id: "analytics",
    title: () => "Ship insights",
    detail: () => "Live counts, status mix and conversion so the founder can see if the product is working.",
  },
  {
    id: "calendar",
    title: () => "Ship a week calendar",
    detail: () => "A Mon–Sun board of dated work.",
  },
  {
    id: "csv_export",
    title: () => "Export CSV",
    detail: () => "Download records for another tool or the accountant.",
  },
  {
    id: "csv_import",
    title: () => "Import CSV",
    detail: () => "Paste a spreadsheet and create records in bulk.",
  },
  {
    id: "bulk",
    title: () => "Bulk status updates",
    detail: () => "Update every visible row in one action.",
  },
  {
    id: "assign",
    title: () => "Assign work to owners",
    detail: () => "Every record can have an owner or driver.",
  },
  {
    id: "cluster",
    title: () => "Group related work",
    detail: () => "Home view groups records by neighborhood, tag or area.",
  },
  {
    id: "standing",
    title: () => "Recurring / standing work",
    detail: () => "Mark work that should come back every week.",
  },
  {
    id: "reminders",
    title: () => "Due-today board",
    detail: () => "What needs attention today, on the home screen.",
  },
  {
    id: "load",
    title: () => "Workload / capacity",
    detail: () => "How much open work sits on each owner or van.",
  },
];

export function catalogById(id: ProductFeatureId) {
  return FEATURE_CATALOG.find((f) => f.id === id);
}

export function hasFeature(product: CompanyProduct | undefined, id: ProductFeatureId) {
  return Boolean(product?.features?.includes(id));
}

export function featureTask(def: FeatureDef, company: Pick<Company, "name" | "idea">, product: CompanyProduct): BuildTask {
  return {
    id: newId(),
    area: "improve",
    feature: def.id,
    title: def.title(company, product),
    detail: def.detail(company, product),
    status: "open",
    createdAt: new Date().toISOString(),
  };
}

export function inferModules(company: Pick<Company, "name" | "idea">): ProductFeatureId[] {
  const t = text(company);
  const out: ProductFeatureId[] = [];
  const add = (id: ProductFeatureId) => {
    if (!out.includes(id)) out.push(id);
  };
  if (/\b(chatbots?|chat bot|assistant|copilot|conversational|support chat)\b/.test(t)) {
    add("chat");
    add("knowledge");
  }
  if (/\b(ai agents?|agent platform|multi-?agent|autonomous agents?|orchestrat|agent builder|agentic)\b/.test(t)) {
    add("agents");
    add("knowledge");
    add("analytics");
  }
  if (/\b(rag|knowledge base|wiki|docs bot)\b/.test(t)) add("knowledge");
  if (/\b(ai|llm|gpt)\b/.test(t)) add("chat");
  if (/\b(florists?|flowers?|floristry|route|delivery|stops?|driver|courier)\b/.test(t)) {
    add("calendar");
    add("assign");
    add("standing");
    add("reminders");
    add("load");
    add("cluster");
  }
  if (/\b(incidents?|sre|uptime|on-?call)\b/.test(t)) {
    add("analytics");
    add("search");
    add("reminders");
  }
  add("search");
  add("analytics");
  return out;
}

function seedAssistants(company: Pick<Company, "name" | "idea" | "targetCustomer">) {
  const t = text(company);
  if (/\b(agent platform|multi-?agent|orchestrat|agent builder)\b/.test(t)) {
    return [
      { name: "Orchestrator", role: "Router", instructions: `Decide which specialist should handle a request for ${company.name}. Idea: ${company.idea.slice(0, 400)}` },
      { name: "Researcher", role: "Analyst", instructions: `Gather facts and options for ${company.targetCustomer || "the customer"} using the knowledge base.` },
      { name: "Operator", role: "Doer", instructions: `Turn a decision into a short action list inside ${company.name}.` },
    ];
  }
  return [
    { name: `${company.name} assistant`, role: "Helper", instructions: `You help ${company.targetCustomer || "users"} with ${company.idea.slice(0, 400)}. Stay concrete. Do not invent customers.` },
    { name: "Support", role: "Support", instructions: `Answer product questions for ${company.name}. If you do not know, say so and point to the founder.` },
  ];
}

export async function enableFeature(slug: string, id: ProductFeatureId, company?: Pick<Company, "name" | "idea" | "targetCustomer">) {
  await productStore.update(slug, (p) => {
    p.features ??= [];
    if (!p.features.includes(id)) p.features.push(id);
    const first = p.spec?.entities[0];
    const addField = (entityKey: string, field: SpecEntity["fields"][number]) => {
      const ent = p.spec?.entities.find((e) => e.key === entityKey);
      if (!ent || ent.fields.some((f) => f.key === field.key)) return;
      ent.fields.push(field);
    };
    if (id === "assign" && first) addField(first.key, { key: "driver", label: "Owner", type: "text" });
    if (id === "standing" && first) {
      addField(first.key, { key: "standing", label: "Standing", type: "select", options: ["one-off", "weekly"] });
    }
    if (id === "load" && first && !first.fields.some((f) => f.key === "stems" || f.key === "qty" || f.key === "load")) {
      addField(first.key, { key: "qty", label: "Qty", type: "text" });
    }
    if (id === "agents" && !p.assistants.length && company) {
      p.assistants = seedAssistants(company).map((a) => ({
        id: newId(),
        name: a.name,
        role: a.role,
        instructions: a.instructions,
      }));
    }
    if (id === "knowledge" && !p.knowledge.length && company) {
      p.knowledge = [
        {
          id: newId(),
          title: `What ${company.name} does`,
          body: company.idea.slice(0, 800),
          createdAt: new Date().toISOString(),
        },
        {
          id: newId(),
          title: "Who it is for",
          body: company.targetCustomer || "The customers named in the brief.",
          createdAt: new Date().toISOString(),
        },
      ];
    }
    if (id === "chat" && !p.chats.length && company) {
      p.chats = [
        {
          id: newId(),
          role: "assistant",
          text: `Hi — I am the ${company.name} assistant. Ask about the product, your data, or what to do next.`,
          createdAt: new Date().toISOString(),
        },
      ];
    }
  });
}

export function dayField(entity: SpecEntity | undefined) {
  if (!entity) return undefined;
  return entity.fields.find((f) => f.key === "day" || f.type === "date" || /day|date/i.test(f.key))?.key ?? entity.filterField;
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
