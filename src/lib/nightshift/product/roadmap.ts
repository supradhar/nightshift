import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { BuildTask, CompanyProduct, ProductFeatureId } from "./types";
import { productStore } from "./store";
import { catalogById, featureTask, inferModules, MODULES } from "./features";

export const ROADMAP_INSTRUCTION = `
After the prose report, add this exact heading and a JSON array of 3 development tasks that would make THIS product more successful (chatbot, AI agents, knowledge base, calendar, search — whatever THIS idea actually needs, not a generic SaaS list):

## Build next
\`\`\`json
[{"module":"chat","title":"Ship in-product chatbot","detail":"Operators ask the product questions.","why":"Support load"}]
\`\`\`

module must be one of: ${MODULES.join(", ")}. Only propose modules that fit the idea. Do not repeat work already live.`;

function normalizeModule(raw: string): ProductFeatureId | undefined {
  const s = raw.toLowerCase().replace(/[^a-z_]/g, "");
  if ((MODULES as string[]).includes(s)) return s as ProductFeatureId;
  if (/\b(chatbot|bot|assistant|copilot)\b/.test(raw)) return "chat";
  if (/\b(rag|wiki|docs)\b/.test(raw)) return "knowledge";
  if (/\b(agent)\b/.test(raw)) return "agents";
  if (/\b(metric|insight|dashboard|analytics)\b/.test(raw)) return "analytics";
  if (/\b(cal|week|schedule)\b/.test(raw)) return "calendar";
  if (/\b(search)\b/.test(raw)) return "search";
  if (/\b(csv|export)\b/.test(raw)) return "csv_export";
  if (/\b(import)\b/.test(raw)) return "csv_import";
  return undefined;
}

export function parseRoadmapJson(text: string): { module: ProductFeatureId; title: string; detail: string }[] {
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
        const feature = normalizeModule(String(row.module ?? ""));
        if (!feature) return undefined;
        return {
          module: feature,
          title: String(row.title || catalogById(feature)?.title({ name: "Product", idea: "" }, {} as CompanyProduct)).slice(0, 120),
          detail: String(row.detail || row.why || "").slice(0, 400),
        };
      })
      .filter(Boolean) as { module: ProductFeatureId; title: string; detail: string }[];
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
        .slice(0, 3)
        .map((id) => {
          const def = catalogById(id)!;
          return { module: id, title: def.title(company, p), detail: def.detail(company, p) };
        });
    }
    for (const row of proposed.slice(0, 3)) {
      if (titleTaken(p, row.title)) continue;
      const def = catalogById(row.module);
      const firstShip = !alreadyEnabled(p, row.module) && !waitingToEnable(p, row.module);
      const task: BuildTask = {
        id: newId(),
        area: "improve",
        feature: firstShip ? row.module : undefined,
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
            title,
            detail: research.replace(/##\s*Build next[\s\S]*$/, "").trim().slice(0, 400) || "Ship the next thing that would make this product more successful.",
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
  const rows = inferModules(company)
    .slice(0, 3)
    .map((id) => {
      const def = catalogById(id)!;
      const dummy = { features: [], buildTasks: [] } as unknown as CompanyProduct;
      return { module: id, title: def.title(company, dummy), detail: def.detail(company, dummy) };
    });
  return `## Build next
\`\`\`json
${JSON.stringify(rows, null, 2)}
\`\`\``;
}
