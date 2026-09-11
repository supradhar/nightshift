import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { BuildTask, CompanyProduct, ProductFeatureId } from "./types";
import { productStore } from "./store";
import { catalogById, featureTask, inferModules, MODULES } from "./features";

export interface ProposedBuild {
  module?: ProductFeatureId;
  custom?: boolean;
  title: string;
  detail: string;
}

export const ROADMAP_INSTRUCTION = `
After the prose report, add this exact heading and a JSON array of 3 development tasks that would make THIS product more successful. Prefer a NEW custom screen or data model discovered in the live sources (module "custom"). Use a catalog module only when that exact capability is not live yet.

## Build next
\`\`\`json
[{"module":"custom","title":"Standing-order matcher","detail":"Match weekly recurring shops to vans from the research finding.","why":"Competitors only do one-off stops"}]
\`\`\`

module is "custom" OR one of: ${MODULES.join(", ")}. Titles must be specific to THIS idea. Do not repeat work already live.`;

function normalizeModule(raw: string): ProductFeatureId | "custom" | undefined {
  const s = raw.toLowerCase().replace(/[^a-z_]/g, "");
  if (s === "custom" || s === "new" || s === "feature" || s === "screen") return "custom";
  if ((MODULES as string[]).includes(s)) return s as ProductFeatureId;
  if (/\b(chatbot|bot|assistant|copilot)\b/.test(raw)) return "chat";
  if (/\b(rag|wiki|docs)\b/.test(raw)) return "knowledge";
  if (/\b(agent)\b/.test(raw)) return "agents";
  if (/\b(metric|insight|dashboard|analytics)\b/.test(raw)) return "analytics";
  if (/\b(cal|week|schedule)\b/.test(raw)) return "calendar";
  if (/\b(search)\b/.test(raw)) return "search";
  if (/\b(csv|export)\b/.test(raw)) return "csv_export";
  if (/\b(import)\b/.test(raw)) return "csv_import";
  return "custom";
}

export function parseRoadmapJson(text: string): ProposedBuild[] {
  const fence = text.match(/##\s*Build next[\s\S]*?```(?:json)?\s*([\s\S]*?)```/i) ?? text.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/i);
  const raw = (fence ? fence[1] : "").trim();
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start < 0 || end <= start) return [];
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Array<{ module?: string; title?: string; detail?: string; why?: string }>;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row) => {
        const title = String(row.title || "").trim();
        if (!title) return undefined;
        const kind = normalizeModule(String(row.module ?? "custom"));
        if (!kind || kind === "custom") {
          return { custom: true, title: title.slice(0, 120), detail: String(row.detail || row.why || "").slice(0, 400) };
        }
        return {
          module: kind,
          title: title.slice(0, 120),
          detail: String(row.detail || row.why || catalogById(kind)?.detail({ name: "Product", idea: "" }, {} as CompanyProduct) || "").slice(0, 400),
        };
      })
      .filter(Boolean) as ProposedBuild[];
  } catch {
    return [];
  }
}

function titleTaken(product: CompanyProduct, title: string) {
  const needle = title.trim().toLowerCase();
  if (!needle) return false;
  return product.buildTasks.some((t) => t.status === "open" && t.title.trim().toLowerCase() === needle);
}

function waitingToEnable(product: CompanyProduct, module: ProductFeatureId) {
  return product.buildTasks.some((t) => t.feature === module && t.status === "open");
}

function alreadyEnabled(product: CompanyProduct, module: ProductFeatureId) {
  return Boolean(product.features?.includes(module));
}

export async function queueModules(company: Pick<Company, "id" | "slug" | "name" | "idea">, modules: ProductFeatureId[]) {
  const added: BuildTask[] = [];
  await productStore.update(company.slug, (p) => {
    p.buildTasks ??= [];
    p.features ??= [];
    for (const id of modules) {
      if (alreadyEnabled(p, id) || waitingToEnable(p, id)) continue;
      const def = catalogById(id);
      if (!def) continue;
      const task = featureTask(def, company, p);
      p.buildTasks.push(task);
      added.push(task);
    }
  });
  return added;
}

function pushTask(p: CompanyProduct, task: BuildTask, added: BuildTask[]) {
  p.buildTasks.push(task);
  added.push(task);
  p.events.unshift({
    id: newId(),
    kind: "backlog",
    detail: `Research queued: ${task.title}`,
    createdAt: task.createdAt,
  });
}

function headingFromResearch(research: string) {
  const m = research.match(/^##\s+(?!Build next)(.+)$/m);
  return (m?.[1] ?? "next capability").replace(/[#*`]/g, "").trim().slice(0, 80);
}

export async function ingestResearchRoadmap(company: Company, research: string): Promise<BuildTask[]> {
  let proposed = parseRoadmapJson(research);
  const added: BuildTask[] = [];
  await productStore.update(company.slug, (p) => {
    p.buildTasks ??= [];
    p.features ??= [];
    if (!proposed.length) {
      proposed = inferModules(company)
        .filter((id) => !alreadyEnabled(p, id) && !waitingToEnable(p, id))
        .slice(0, 2)
        .map((id) => {
          const def = catalogById(id)!;
          return { module: id, title: def.title(company, p), detail: def.detail(company, p) };
        });
      const heading = headingFromResearch(research);
      proposed.push({
        custom: true,
        title: `Ship ${heading}`.slice(0, 120),
        detail: research.replace(/##\s*Build next[\s\S]*$/, "").trim().slice(0, 400),
      });
    }
    for (const row of proposed.slice(0, 3)) {
      if (titleTaken(p, row.title)) continue;
      if (row.custom || !row.module) {
        const task: BuildTask = {
          id: newId(),
          area: "improve",
          custom: true,
          title: row.title,
          detail: row.detail,
          status: "open",
          createdAt: new Date().toISOString(),
        };
        pushTask(p, task, added);
        continue;
      }
      const def = catalogById(row.module);
      const firstShip = !alreadyEnabled(p, row.module) && !waitingToEnable(p, row.module);
      const task: BuildTask = {
        id: newId(),
        area: "improve",
        feature: firstShip ? row.module : undefined,
        custom: !firstShip,
        title: row.title,
        detail: row.detail || def?.detail(company, p) || "",
        status: "open",
        createdAt: new Date().toISOString(),
      };
      pushTask(p, task, added);
    }
    if (!added.length) {
      const title = `From research: ${headingFromResearch(research)}`;
      if (!titleTaken(p, title)) {
        pushTask(
          p,
          {
            id: newId(),
            area: "improve",
            custom: true,
            title,
            detail: research.replace(/##\s*Build next[\s\S]*$/, "").trim().slice(0, 400) || "Ship the next thing live sources say this product is missing.",
            status: "open",
            createdAt: new Date().toISOString(),
          },
          added,
        );
      }
    }
  });
  return added;
}

export function draftBuildNext(company: Pick<Company, "name" | "idea">) {
  const rows = [
    ...inferModules(company)
      .slice(0, 2)
      .map((id) => {
        const def = catalogById(id)!;
        const dummy = { features: [], buildTasks: [] } as unknown as CompanyProduct;
        return { module: id, title: def.title(company, dummy), detail: def.detail(company, dummy) };
      }),
    {
      module: "custom",
      title: `A screen only ${company.name} needs`,
      detail: `Build the capability implied by “${company.idea.slice(0, 80)}” that a generic CRUD app would miss.`,
    },
  ];
  return `## Build next
\`\`\`json
${JSON.stringify(rows, null, 2)}
\`\`\``;
}
