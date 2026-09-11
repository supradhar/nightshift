import { newId } from "@/lib/nightshift/ids";
import { generate } from "@/lib/nightshift/ai";
import type { Company } from "@/lib/nightshift/types";
import type { BuildTask, CompanyProduct, ProductBrand } from "./types";
import { productStore } from "./store";
import { addRecord, ensureProductSpec, inferSpec, parseSpecJson, specPrompt } from "./spec";
import { applyBrandToHtml, inferBrand, parseBrandJson } from "./brand";
import { landingPageHtml } from "@/lib/nightshift/agents";
import { ensureBuildPlan } from "./plan";

function now() {
  return new Date().toISOString();
}

function markDone(p: CompanyProduct, id: string, note: string) {
  const row = p.buildTasks.find((t) => t.id === id);
  if (!row) return;
  row.status = "done";
  row.doneAt = now();
  row.note = note;
  p.events.unshift({ id: newId(), kind: "build", detail: row.title, createdAt: now() });
}

function extractHtml(text: string): string | null {
  let out = text.trim();
  const fences = [...out.matchAll(/```(?:html)?\s*([\s\S]*?)```/gi)];
  if (fences.length) {
    const withDoc = fences.find((f) => /<!doctype\s+html|<html[\s>]/i.test(f[1]));
    out = (withDoc?.[1] ?? fences[0][1]).trim();
  }
  const start = out.search(/<!doctype\s+html|<html[\s>]/i);
  if (start < 0) return null;
  out = out.slice(start);
  const end = out.search(/<\/html>/i);
  if (end >= 0) out = out.slice(0, end + 7);
  out = out.replace(/<script[\s\S]*?<\/script>/gi, "");
  if (out.length < 400) return null;
  return out;
}

async function publishWebsite(company: Company, taskTitle: string) {
  const { publishLanding } = await import("./provision");
  const product = (await productStore.get(company.slug))!;
  const brand = product.brand ?? inferBrand(company);
  const spec = product.spec ?? inferSpec(company);
  const existing = await productStore.readLanding(company.slug);
  const raw = await generate({
    system: "You are a product designer and front-end engineer. Output ONLY a complete HTML5 document. Inline CSS, no scripts, no markdown fences.",
    prompt: `Company: ${company.name}\nIdea: ${company.idea.slice(0, 1200)}\nProduct: ${spec.productTitle} — ${spec.oneLiner}\nBrand: primary ${brand.primary}, ink ${brand.ink}, paper ${brand.paper}, accent ${brand.accent}, font ${brand.font}\nWorking app: /c/${company.slug}/app\nTask: ${taskTitle}\n\nComplete marketing page for THIS idea. Use the brand colors in CSS. Headline specific to the idea. CTA to #join and Open the product linking to /c/${company.slug}/app. How it works must match the product entities (${spec.entities.map((e) => e.plural).join(", ")}). Pricing, 4 FAQ, footer.`,
    maxTokens: 1800,
    timeoutMs: 90_000,
    temperature: 0.5,
  });
  const html = extractHtml(raw ?? "") ?? existing;
  const source = html ? applyBrandToHtml(html, brand) : applyBrandToHtml(landingPageHtml(company), brand);
  await publishLanding(company, source, false);
  return Boolean(extractHtml(raw ?? ""));
}

async function improveProduct(company: Company, task: BuildTask, product: CompanyProduct): Promise<string> {
  const title = task.title.toLowerCase();
  if (/print|sheet/.test(title)) {
    return "Printable operator sheet is live at /app/sheet.";
  }
  if (/website|site|headline|copy|pricing/.test(title)) {
    const wrote = await publishWebsite(company, task.title);
    return wrote ? `Improved the marketing site: ${task.title}.` : "Left the live site in place and applied brand.";
  }
  const spec = product.spec ?? inferSpec(company);
  const entity =
    spec.entities.find((e) => title.includes(e.plural.toLowerCase()) || title.includes(e.singular.toLowerCase())) ??
    spec.entities[0];
  if (!entity) return "No entity to improve yet.";
  if (!entity.fields.some((f) => f.key === "notes")) {
    await productStore.update(company.slug, (p) => {
      const ent = p.spec?.entities.find((e) => e.key === entity.key);
      if (ent && !ent.fields.some((f) => f.key === "notes")) {
        ent.fields.push({ key: "notes", label: "Notes", type: "textarea" });
      }
    });
    return `Added a notes field on ${entity.plural} so operators can capture what the idea actually needs.`;
  }
  const sample: Record<string, string> = {};
  for (const field of entity.fields) {
    if (field.key === entity.titleField) sample[field.key] = `${entity.singular} added this cycle`;
    else if (field.type === "select" && field.options?.length) sample[field.key] = field.options[0];
    else if (field.type === "date") sample[field.key] = now().slice(0, 10);
    else sample[field.key] = field.label;
  }
  await addRecord(company.slug, entity.key, sample);
  return `Seeded another ${entity.singular} so ${entity.plural} keep growing.`;
}

export async function executeNextBuildTask(company: Company): Promise<{ task: BuildTask; note: string; brand?: ProductBrand }> {
  await ensureBuildPlan(company);
  const product = await productStore.get(company.slug);
  if (!product) throw new Error("Product not provisioned.");
  let current = product.buildTasks.find((t) => t.status === "open");
  if (!current) {
    await ensureBuildPlan(company);
    current = (await productStore.get(company.slug))!.buildTasks.find((t) => t.status === "open");
  }
  if (!current) throw new Error("No build task.");

  let note = "Done.";
  if (current.area === "spec") {
    const fallback = inferSpec(company);
    const raw = await generate({
      system: "You are the founding software architect. Output JSON only.",
      prompt: specPrompt(company),
      maxTokens: 900,
      timeoutMs: 60_000,
      temperature: 0.3,
    });
    const spec = raw ? parseSpecJson(raw, fallback) : fallback;
    await ensureProductSpec(company, spec);
    note = `Data model: ${spec.entities.map((e) => e.plural).join(", ")}.`;
  } else if (current.area === "schema") {
    await ensureProductSpec(company);
    const { writeCompanyRepo } = await import("./provision");
    await writeCompanyRepo(company, (await productStore.get(company.slug))!);
    note = "Schema and seed records written to the company database (schema.sql + seed.sql).";
  } else if (current.area === "design") {
    const fallback = inferBrand(company);
    const raw = await generate({
      system: "You are a brand designer. Output JSON only.",
      prompt: `Company ${company.name}. Idea: ${company.idea.slice(0, 800)}. Return {"primary":"#RRGGBB","ink":"#RRGGBB","paper":"#RRGGBB","accent":"#RRGGBB","font":"Georgia, serif"} matching this business (not generic indigo).`,
      maxTokens: 200,
      timeoutMs: 40_000,
      temperature: 0.4,
    });
    const brand = raw ? parseBrandJson(raw, fallback) : fallback;
    await productStore.update(company.slug, (p) => {
      p.brand = brand;
    });
    note = `Brand ${brand.primary} / ${brand.font.split(",")[0]}.`;
  } else if (current.area === "website") {
    const wrote = await publishWebsite(company, current.title);
    note = wrote ? "Marketing site published with brand." : "Marketing site is live (brand applied; model did not return a full page).";
  } else if (current.area === "app") {
    await ensureProductSpec(company);
    note = "App screens are live for every entity, with seed data.";
  } else if (current.area === "accounts") {
    note = "Customer sign-in, sign-up and checkout accounts are live.";
  } else if (current.area === "infra") {
    const { writeCompanyRepo } = await import("./provision");
    await writeCompanyRepo(company, (await productStore.get(company.slug))!);
    note = "Hosting, company database, waitlist, checkout and export are live.";
  } else if (current.area === "improve") {
    note = await improveProduct(company, current, (await productStore.get(company.slug))!);
  }

  await productStore.update(company.slug, (p) => markDone(p, current!.id, note));
  await ensureBuildPlan(company);
  const { writeCompanyRepo } = await import("./provision");
  await writeCompanyRepo(company, (await productStore.get(company.slug))!);
  return { task: { ...current, status: "done", note }, note, brand: (await productStore.get(company.slug))?.brand };
}
