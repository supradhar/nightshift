import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { BuildTask, CompanyProduct } from "./types";
import { productStore } from "./store";

function now() {
  return new Date().toISOString();
}

function task(area: BuildTask["area"], title: string, detail: string): BuildTask {
  return { id: newId(), area, title, detail, status: "open", createdAt: now() };
}

export function initialBuildPlan(company: Pick<Company, "name" | "idea">): BuildTask[] {
  return [
    task("spec", "Design the data model", `Turn “${company.idea.slice(0, 80)}” into entities, fields and screens.`),
    task("schema", "Write the database schema", "Exportable SQL plus seeded records so the product is not empty."),
    task("design", "Create the brand", "Color, type and graphic system for the site and the app."),
    task("website", "Ship the marketing website", "Public site with waitlist, pricing and a link into the product."),
    task("app", "Ship the working product", "Live screens for every entity, filters and seeded work."),
    task("accounts", "Turn on customer accounts", "Sign in, sign up, and checkout creating a login."),
    task("infra", "Connect waitlist, payments and email", "Hosting, database file, checkout and outbound mail."),
    task("improve", "Printable operator sheet", "A print view operators can take on the road."),
  ];
}

export function replenishBuildPlan(company: Pick<Company, "name" | "idea">, product: CompanyProduct): BuildTask[] {
  const spec = product.spec;
  const entities = spec?.entities ?? [];
  const done = product.buildTasks.filter((t) => t.status === "done").length;
  const entity = entities[done % Math.max(entities.length, 1)];
  const n = done + 1;
  return [
    task("improve", `Improve ${entity?.plural ?? "the product"} (cycle ${n})`, `Keep ${company.name} moving: tighter copy, better seed data, or a field operators need.`),
    task("website", `Refresh the website (cycle ${n})`, "Update headline, proof and pricing so the live site matches the product."),
    task("design", `Tighten the brand (cycle ${n})`, "Keep color and type consistent across site, app and print."),
  ];
}

export async function ensureBuildPlan(company: Pick<Company, "id" | "slug" | "name" | "idea">) {
  await productStore.update(company.slug, (p) => {
    p.buildTasks ??= [];
    if (!p.buildTasks.length) p.buildTasks = initialBuildPlan(company);
    const open = p.buildTasks.filter((t) => t.status === "open").length;
    if (open === 0) p.buildTasks.push(...replenishBuildPlan(company, p));
  });
}
