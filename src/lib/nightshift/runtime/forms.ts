import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { serializeCsv } from "@/lib/platform/csv";

/**
 * Custom intake form builder, field validator, honeypot spam filter,
 * and submission store for provisioned company apps.
 */

export type IntakeFieldType = "text" | "email" | "textarea" | "select" | "number" | "checkbox";

export interface IntakeField {
  key: string;
  label: string;
  type: IntakeFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export interface IntakeFormDefinition {
  id: string;
  slug: string;
  title: string;
  description: string;
  fields: IntakeField[];
  active: boolean;
  createdAt: string;
}

export interface IntakeSubmission {
  id: string;
  formId: string;
  values: Record<string, string>;
  submittedAt: string;
  sourceIp?: string;
}

interface FormsStoreShape {
  forms: IntakeFormDefinition[];
  submissions: IntakeSubmission[];
}

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "runtime-forms.json");
}

async function readStore(slug: string): Promise<FormsStoreShape> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as Partial<FormsStoreShape>;
    return {
      forms: parsed.forms ?? [],
      submissions: parsed.submissions ?? [],
    };
  } catch {
    return { forms: [], submissions: [] };
  }
}

async function writeStore(slug: string, data: FormsStoreShape): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Validate a submission payload against a form's field schema and check the honeypot field. */
export function validateFormSubmission(
  form: IntakeFormDefinition,
  rawValues: Record<string, unknown>,
  honeypotValue?: string,
): { ok: true; cleanValues: Record<string, string> } | { ok: false; errors: Record<string, string> } {
  if (honeypotValue && honeypotValue.trim().length > 0) {
    return { ok: false, errors: { _form: "Spam check triggered" } };
  }

  const errors: Record<string, string> = {};
  const cleanValues: Record<string, string> = {};

  for (const field of form.fields) {
    const raw = rawValues[field.key];
    const str = raw === undefined || raw === null ? "" : String(raw).trim();

    if (field.required && !str) {
      errors[field.key] = `${field.label} is required`;
      continue;
    }
    if (!str) {
      cleanValues[field.key] = "";
      continue;
    }

    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
      errors[field.key] = `${field.label} must be a valid email address`;
      continue;
    }
    if (field.type === "number" && !Number.isFinite(Number(str))) {
      errors[field.key] = `${field.label} must be a number`;
      continue;
    }
    if (field.type === "select" && field.options?.length && !field.options.includes(str)) {
      errors[field.key] = `${field.label} must be one of the available options`;
      continue;
    }

    cleanValues[field.key] = str.slice(0, 4000);
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, cleanValues };
}

export const companyForms = {
  async list(slug: string): Promise<FormsStoreShape> {
    return readStore(slug);
  },

  async ensureDefaultForm(slug: string, companyName: string): Promise<IntakeFormDefinition> {
    const store = await readStore(slug);
    if (store.forms.length) return store.forms[0]!;
    const form: IntakeFormDefinition = {
      id: newId("frm"),
      slug: "onboarding",
      title: `${companyName} Customer Intake`,
      description: "Collect structured onboarding details directly into your product workspace.",
      active: true,
      createdAt: new Date().toISOString(),
      fields: [
        { key: "full_name", label: "Full name", type: "text", required: true, placeholder: "Jane Doe" },
        { key: "email", label: "Work email", type: "email", required: true, placeholder: "jane@company.com" },
        {
          key: "team_size",
          label: "Team size",
          type: "select",
          required: true,
          options: ["1-5", "6-25", "26-100", "100+"],
        },
        { key: "goal", label: "Primary goal", type: "textarea", required: false, placeholder: "What are you hoping to automate first?" },
      ],
    };
    store.forms.push(form);
    await writeStore(slug, store);
    return form;
  },

  async createForm(
    slug: string,
    input: { title: string; description?: string; fields: IntakeField[] },
  ): Promise<IntakeFormDefinition> {
    const store = await readStore(slug);
    const formSlug = input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "form";
    const form: IntakeFormDefinition = {
      id: newId("frm"),
      slug: `${formSlug}-${store.forms.length + 1}`,
      title: input.title.trim(),
      description: (input.description ?? "").trim(),
      fields: input.fields,
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.forms.unshift(form);
    await writeStore(slug, store);
    return form;
  },

  async submit(
    slug: string,
    formId: string,
    rawValues: Record<string, unknown>,
    honeypot?: string,
  ): Promise<{ ok: true; submission: IntakeSubmission } | { ok: false; errors: Record<string, string> }> {
    const store = await readStore(slug);
    const form = store.forms.find((f) => f.id === formId && f.active);
    if (!form) {
      return { ok: false, errors: { _form: "Form not found or inactive" } };
    }
    const validated = validateFormSubmission(form, rawValues, honeypot);
    if (!validated.ok) return validated;

    const submission: IntakeSubmission = {
      id: newId("sub"),
      formId: form.id,
      values: validated.cleanValues,
      submittedAt: new Date().toISOString(),
    };
    store.submissions.unshift(submission);
    await writeStore(slug, store);
    return { ok: true, submission };
  },

  async exportCsv(slug: string, formId: string): Promise<string> {
    const store = await readStore(slug);
    const form = store.forms.find((f) => f.id === formId);
    if (!form) return "";
    const subs = store.submissions.filter((s) => s.formId === formId);
    const headers = ["id", "submittedAt", ...form.fields.map((f) => f.key)];
    return serializeCsv(
      headers,
      subs.map((s) => ({
        id: s.id,
        submittedAt: s.submittedAt,
        ...s.values,
      })),
    );
  },
};
