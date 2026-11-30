import type { Workflow, Run } from "@/lib/engine/types";
import type { Feedback, Location, ReviewEvent, User } from "@/lib/reviews/types";
import type { Company, LedgerEntry, Lead, Subscription, AccountConnections } from "@/lib/nightshift/types";
import type { CompanyProduct, ProductOrder, ProductRecord } from "@/lib/nightshift/product/types";
import { buildInsert, selectFrom } from "./sql-builder";
import { executeNeonSql } from "./driver";
import type { SqlParamQuery } from "./types";

/**
 * Typed PostgreSQL repository mappers and upsert builders for TapReview,
 * FlowForge, and Nightshift domain entities.
 */

export function userToUpsertQuery(user: User): SqlParamQuery {
  return buildInsert(
    "users",
    {
      id: user.id,
      email: user.email,
      password_hash: user.passwordHash,
      plan: user.plan,
      stripe_customer_id: user.stripeCustomerId ?? null,
      stripe_subscription_id: user.stripeSubscriptionId ?? null,
      created_at: user.createdAt,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function locationToUpsertQuery(loc: Location): SqlParamQuery {
  return buildInsert(
    "locations",
    {
      id: loc.id,
      user_id: loc.userId,
      slug: loc.slug,
      name: loc.name,
      google_review_url: loc.googleReviewUrl,
      tagline: loc.tagline,
      accent: loc.accent,
      notify_email: loc.notifyEmail,
      created_at: loc.createdAt,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function reviewEventToUpsertQuery(ev: ReviewEvent): SqlParamQuery {
  return buildInsert(
    "review_events",
    {
      id: ev.id,
      location_id: ev.locationId,
      type: ev.type,
      rating: ev.rating ?? null,
      src: ev.src ?? null,
      ts: ev.ts,
    },
    { conflictTarget: ["id"], updateOnConflict: false },
  );
}

export function feedbackToUpsertQuery(fb: Feedback): SqlParamQuery {
  return buildInsert(
    "review_feedback",
    {
      id: fb.id,
      location_id: fb.locationId,
      rating: fb.rating,
      message: fb.message,
      name: fb.name,
      contact: fb.contact,
      resolved: fb.resolved,
      ts: fb.ts,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function workflowToUpsertQuery(wf: Workflow): SqlParamQuery {
  return buildInsert(
    "workflows",
    {
      id: wf.id,
      name: wf.name,
      description: wf.description,
      enabled: wf.enabled,
      trigger_json: JSON.stringify(wf.trigger),
      steps_json: JSON.stringify(wf.steps),
      vars_json: JSON.stringify(wf.vars ?? {}),
      template_id: wf.templateId ?? null,
      run_count: wf.runCount,
      last_run_at: wf.lastRunAt ?? null,
      created_at: wf.createdAt,
      updated_at: wf.updatedAt,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function runToUpsertQuery(run: Run): SqlParamQuery {
  return buildInsert(
    "workflow_runs",
    {
      id: run.id,
      workflow_id: run.workflowId,
      workflow_name: run.workflowName,
      triggered_by: run.triggeredBy,
      status: run.status,
      started_at: run.startedAt,
      finished_at: run.finishedAt ?? null,
      duration_ms: run.durationMs ?? null,
      input_json: JSON.stringify(run.input ?? {}),
      logs_json: JSON.stringify(run.logs ?? []),
      error: run.error ?? null,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function subscriptionToUpsertQuery(sub: Subscription, connections?: AccountConnections): SqlParamQuery {
  return buildInsert(
    "nightshift_accounts",
    {
      user_id: sub.userId,
      tier: sub.tier,
      credits_used: sub.creditsUsed,
      credits_reset_at: sub.periodStart,
      stripe_customer_id: sub.stripeCustomerId ?? null,
      stripe_subscription_id: sub.stripeSubscriptionId ?? null,
      connections_json: JSON.stringify(connections ?? {}),
    },
    { conflictTarget: ["user_id"], updateOnConflict: true },
  );
}

export function companyToUpsertQuery(c: Company): SqlParamQuery {
  return buildInsert(
    "companies",
    {
      id: c.id,
      user_id: c.userId,
      slug: c.slug,
      name: c.name,
      idea: c.idea,
      description: c.description,
      target_customer: c.targetCustomer,
      status: c.status,
      website_status: c.websiteStatus,
      website_html: c.websiteHtml ?? null,
      website_updated_at: c.websiteUpdatedAt ?? null,
      external_url: c.externalUrl ?? null,
      auto_run: c.autoRun ?? true,
      run_cadence: c.runCadence ?? "always",
      run_hour: c.runHour,
      timezone: c.timezone,
      last_run_at: c.lastCycleAt ?? null,
      last_evening_date: c.lastSummaryDate ?? null,
      pending_cycle_at: c.pendingCycleAt ?? null,
      created_at: c.createdAt,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function leadToUpsertQuery(companyId: string, lead: Lead): SqlParamQuery {
  return buildInsert(
    "company_leads",
    {
      id: lead.id,
      company_id: companyId,
      name: lead.name,
      email: lead.email,
      company_name: lead.company,
      source: lead.source ?? "paste",
      sequence_step: lead.sequenceStep ?? 0,
      contacted_at: lead.contactedAt ?? null,
      last_subject: lead.lastSubject ?? null,
      last_emailed_at: lead.lastEmailedAt ?? null,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function ledgerToUpsertQuery(companyId: string, entry: LedgerEntry): SqlParamQuery {
  return buildInsert(
    "company_ledger",
    {
      id: entry.id,
      company_id: companyId,
      entry_date: entry.date,
      kind: entry.kind,
      label: entry.label,
      amount: entry.amount,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function productToUpsertQuery(product: CompanyProduct): SqlParamQuery {
  return buildInsert(
    "company_products",
    {
      company_id: product.companyId,
      slug: product.slug,
      provisioned_at: product.provisionedAt,
      plan_json: JSON.stringify(product.plan),
      spec_json: product.spec ? JSON.stringify(product.spec) : null,
      brand_json: product.brand ? JSON.stringify(product.brand) : null,
      features_json: JSON.stringify(product.features ?? []),
      github_repo: product.githubRepo ?? null,
      last_health_at: product.lastHealthAt ?? null,
      last_health_ok: product.lastHealthOk ?? null,
    },
    { conflictTarget: ["company_id"], updateOnConflict: true },
  );
}

export function productRecordToUpsertQuery(
  companyId: string,
  entityKey: string,
  record: ProductRecord,
): SqlParamQuery {
  return buildInsert(
    "product_records",
    {
      id: record.id,
      company_id: companyId,
      entity_key: entityKey,
      fields_json: JSON.stringify(record.fields),
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export function productOrderToUpsertQuery(companyId: string, order: ProductOrder): SqlParamQuery {
  return buildInsert(
    "product_orders",
    {
      id: order.id,
      company_id: companyId,
      email: order.email,
      name: order.name,
      amount_cents: order.amountCents,
      currency: order.currency,
      status: order.status,
      stripe_session_id: order.stripeSessionId ?? null,
      created_at: order.createdAt,
      paid_at: order.paidAt ?? null,
    },
    { conflictTarget: ["id"], updateOnConflict: true },
  );
}

export async function fetchPgTableCount(table: string, connectionString?: string): Promise<number | null> {
  try {
    const query = selectFrom(table, ["id"]).build();
    const res = await executeNeonSql(`SELECT COUNT(*)::int AS cnt FROM (${query.text}) sub`, query.params, {
      connectionString,
      timeoutMs: 4_000,
    });
    const raw = (res.rows[0] as { cnt?: unknown } | undefined)?.cnt;
    return raw !== undefined ? Number(raw) : 0;
  } catch {
    return null;
  }
}
