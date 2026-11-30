import type { CompanyProduct } from "./types";

/**
 * Customer activation & workspace onboarding progress tracker for provisioned company apps.
 */

export interface ActivationStep {
  id: string;
  label: string;
  completed: boolean;
  weight: number;
}

export interface ProductActivationReport {
  slug: string;
  activationPct: number;
  activated: boolean;
  steps: ActivationStep[];
  nextRecommendedAction: string;
}

export function evaluateProductActivation(product: CompanyProduct): ProductActivationReport {
  const totalRecords = Object.values(product.tables ?? {}).reduce((s, rows) => s + rows.length, 0);
  const doneTasks = (product.buildTasks ?? []).filter((t) => t.status === "done").length;

  const steps: ActivationStep[] = [
    {
      id: "spec_ready",
      label: "Product data model & entities defined",
      completed: Boolean(product.spec && product.spec.entities.length > 0),
      weight: 20,
    },
    {
      id: "records_populated",
      label: "Live workspace records created (>= 3)",
      completed: totalRecords >= 3,
      weight: 20,
    },
    {
      id: "waitlist_capture",
      label: "First waitlist signup captured",
      completed: (product.waitlist ?? []).length > 0,
      weight: 20,
    },
    {
      id: "customer_account",
      label: "First customer login registered",
      completed: (product.customers ?? []).some((c) => Boolean(c.passwordHash)),
      weight: 20,
    },
    {
      id: "revenue_or_build",
      label: "First order paid or build task shipped",
      completed:
        (product.orders ?? []).some((o) => o.status === "paid" || o.status === "mock_paid") ||
        doneTasks > 0,
      weight: 20,
    },
  ];

  const activationPct = steps.filter((s) => s.completed).reduce((sum, s) => sum + s.weight, 0);
  const firstPending = steps.find((s) => !s.completed);

  return {
    slug: product.slug,
    activationPct,
    activated: activationPct >= 80,
    steps,
    nextRecommendedAction: firstPending
      ? firstPending.label
      : "Product is fully activated; scale acquisition via Outreach and Ads.",
  };
}
