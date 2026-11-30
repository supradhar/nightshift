import { NextResponse } from "next/server";
import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { resolveRuntimeAccess } from "@/lib/nightshift/runtime/access";
import { companyForms } from "@/lib/nightshift/runtime/forms";
import { companyWebhooks } from "@/lib/nightshift/runtime/webhooks";
import { nightshift } from "@/lib/nightshift/store";

export const dynamic = "force-dynamic";

const CreateFormSchema = v.object({
  action: v.literal("create_form"),
  title: v.string().trim().min(2).max(120),
  description: v.string().trim().max(300).optional(),
  fields: v
    .array(
      v.object({
        key: v.string().trim().min(1).max(40),
        label: v.string().trim().min(1).max(80),
        type: v.enumOf(["text", "email", "textarea", "select", "number", "checkbox"]),
        required: v.boolean().optional(),
        options: v.array(v.string().trim()).optional(),
      }),
    )
    .min(1),
});

const SubmitFormSchema = v.object({
  action: v.literal("submit").default("submit"),
  formId: v.string().trim().min(1),
  values: v.record(v.unknown()),
  _hp: v.string().optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return error("Company not found", 404);

  const url = new URL(request.url);
  const format = url.searchParams.get("format");
  const formId = url.searchParams.get("formId");

  await companyForms.ensureDefaultForm(slug, company.name);

  if (format === "csv" && formId) {
    const access = await resolveRuntimeAccess(request, slug, "read");
    if (!access.authorized) return error("Unauthorized", 401);
    const csv = await companyForms.exportCsv(slug, formId);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-form-${formId}.csv"`,
      },
    });
  }

  const access = await resolveRuntimeAccess(request, slug, "read");
  const store = await companyForms.list(slug);
  return json({
    forms: store.forms,
    submissions: access.authorized ? store.submissions.slice(0, 100) : [],
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return error("Company not found", 404);

  try {
    const raw = (await request.json()) as Record<string, unknown>;
    if (raw.action === "create_form") {
      const access = await resolveRuntimeAccess(request, slug, "write");
      if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);
      const parsed = CreateFormSchema.parse(raw);
      const form = await companyForms.createForm(slug, parsed);
      await auditTrail.append(slug, {
        actor: access.actor,
        action: "forms.create",
        target: form.id,
        meta: { title: form.title },
      });
      return json({ ok: true, form }, { status: 201 });
    }

    const parsed = SubmitFormSchema.parse(raw);
    const res = await companyForms.submit(slug, parsed.formId, parsed.values, parsed._hp);
    if (!res.ok) {
      return NextResponse.json({ error: "Validation failed", errors: res.errors }, { status: 400 });
    }

    await companyWebhooks.dispatch(slug, "form.submitted", {
      formId: parsed.formId,
      submissionId: res.submission.id,
      values: res.submission.values,
    });

    return json({ ok: true, submission: res.submission }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
