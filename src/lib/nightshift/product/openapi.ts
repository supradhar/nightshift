import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "./types";

/**
 * Dynamic OpenAPI 3.1.0 specification generator for each provisioned Nightshift product.
 */

export interface OpenApiSpecDocument {
  openapi: "3.1.0";
  info: {
    title: string;
    version: string;
    description: string;
  };
  servers: Array<{ url: string }>;
  components: {
    securitySchemes: Record<string, unknown>;
    schemas: Record<string, unknown>;
  };
  paths: Record<string, Record<string, unknown>>;
}

export function buildCompanyOpenApiSpec(
  company: Company,
  product: CompanyProduct,
  baseUrl = "http://localhost:4820",
): OpenApiSpecDocument {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const slug = company.slug;

  const schemas: Record<string, unknown> = {
    CrmDeal: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        contactName: { type: "string" },
        contactEmail: { type: "string", format: "email" },
        valueUsd: { type: "number" },
        stage: { type: "string", enum: ["lead", "qualified", "proposal", "negotiation", "won", "lost"] },
        score: { type: "integer" },
      },
    },
    WebhookEndpoint: {
      type: "object",
      properties: {
        id: { type: "string" },
        url: { type: "string", format: "uri" },
        events: { type: "array", items: { type: "string" } },
        enabled: { type: "boolean" },
      },
    },
  };

  for (const ent of product.spec?.entities ?? []) {
    const props: Record<string, unknown> = {};
    for (const f of ent.fields) {
      props[f.key] = f.options?.length ? { type: "string", enum: f.options } : { type: "string" };
    }
    schemas[`Entity_${ent.key}`] = {
      type: "object",
      properties: {
        id: { type: "string" },
        fields: { type: "object", properties: props },
        createdAt: { type: "string", format: "date-time" },
      },
    };
  }

  const paths: Record<string, Record<string, unknown>> = {
    [`/api/c/${slug}/health`]: {
      get: {
        summary: "Health & stack status",
        responses: { "200": { description: "Stack health summary" } },
      },
    },
    [`/api/c/${slug}/crm`]: {
      get: {
        summary: "List CRM deals and weighted pipeline summary",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Pipeline deals and summary" } },
      },
      post: {
        summary: "Create a CRM deal",
        security: [{ bearerAuth: [] }],
        responses: { "201": { description: "Deal created" } },
      },
    },
    [`/api/c/${slug}/webhooks`]: {
      get: {
        summary: "List registered outbound webhooks and delivery logs",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Webhook list" } },
      },
      post: {
        summary: "Create, toggle, or ping webhooks",
        security: [{ bearerAuth: [] }],
        responses: { "201": { description: "Webhook created or dispatched" } },
      },
    },
    [`/api/c/${slug}/forms`]: {
      get: {
        summary: "List intake forms",
        responses: { "200": { description: "Form definitions" } },
      },
      post: {
        summary: "Submit an intake form or create a new form",
        responses: { "201": { description: "Submission stored" } },
      },
    },
    [`/api/c/${slug}/audit`]: {
      get: {
        summary: "Read or verify hash-chained audit logs",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Audit log entries and verification status" } },
      },
    },
    [`/api/c/${slug}/billing`]: {
      get: {
        summary: "Fetch billing summary, promo codes, and invoices",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Billing portal data" } },
      },
    },
    [`/api/c/${slug}/keys`]: {
      get: {
        summary: "List scoped API keys",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "API keys" } },
      },
      post: {
        summary: "Issue a new scoped API key",
        security: [{ bearerAuth: [] }],
        responses: { "201": { description: "Issued API key" } },
      },
    },
  };

  return {
    openapi: "3.1.0",
    info: {
      title: `${company.name} Product API`,
      version: "1.0.0",
      description: product.spec?.oneLiner || company.idea,
    },
    servers: [{ url: cleanBase }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Issue scoped keys under /c/<slug>/app/webhooks",
        },
      },
      schemas,
    },
    paths,
  };
}
