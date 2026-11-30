import type { Company } from "@/lib/nightshift/types";
import type { ProductSpec, SpecEntity } from "./types";
import { classifyCompanyVertical, type VerticalId } from "@/lib/nightshift/playbooks/verticals";

/**
 * Rich domain product spec blueprints and schema validators for Nightshift-provisioned apps.
 */

export interface DomainSeedBundle {
  spec: ProductSpec;
  seedRows: Record<string, Array<Record<string, string>>>;
  recommendedKpis: string[];
}

const ARCHETYPE_SPECS: Record<VerticalId, (company: Company) => DomainSeedBundle> = {
  b2b_saas: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Workspace`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "accounts",
          singular: "Account",
          plural: "Accounts",
          titleField: "company_name",
          statusField: "health",
          filterField: "tier",
          fields: [
            { key: "company_name", label: "Company", type: "text", required: true },
            { key: "owner", label: "Owner", type: "text", required: true },
            { key: "tier", label: "Plan", type: "select", options: ["Trial", "Standard", "Pro"] },
            { key: "health", label: "Health", type: "select", options: ["Healthy", "Watch", "At Risk"] },
          ],
        },
        {
          key: "workflows",
          singular: "Playbook",
          plural: "Playbooks",
          titleField: "title",
          statusField: "status",
          fields: [
            { key: "title", label: "Title", type: "text", required: true },
            { key: "cadence", label: "Cadence", type: "select", options: ["Daily", "Weekly", "On Event"] },
            { key: "status", label: "Status", type: "select", options: ["Active", "Draft", "Paused"] },
            { key: "notes", label: "Notes", type: "textarea" },
          ],
        },
      ],
    },
    seedRows: {
      accounts: [
        { company_name: "Northwind Ops", owner: "Maya", tier: "Pro", health: "Healthy" },
        { company_name: "Harbor Logistics", owner: "Liam", tier: "Trial", health: "Watch" },
      ],
      workflows: [
        { title: "Onboarding check-in", cadence: "Daily", status: "Active", notes: "Verify setup completion at day 3" },
        { title: "Renewal health digest", cadence: "Weekly", status: "Active", notes: "Summarize weekly seat activity" },
      ],
    },
    recommendedKpis: ["Weekly active workspaces", "Trial-to-paid conversion", "Net dollar retention"],
  }),

  local_services: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Dispatch`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "jobs",
          singular: "Job",
          plural: "Jobs",
          titleField: "customer",
          statusField: "status",
          filterField: "neighborhood",
          printable: true,
          fields: [
            { key: "customer", label: "Customer", type: "text", required: true },
            { key: "address", label: "Address", type: "text", required: true },
            { key: "neighborhood", label: "Zone", type: "select", options: ["North", "Central", "South"] },
            { key: "driver", label: "Tech", type: "text" },
            { key: "day", label: "Day", type: "select", options: ["Mon", "Tue", "Wed", "Thu", "Fri"] },
            { key: "status", label: "Status", type: "select", options: ["Scheduled", "En Route", "Done"] },
          ],
        },
        {
          key: "customers",
          singular: "Client",
          plural: "Clients",
          titleField: "name",
          statusField: "cadence",
          fields: [
            { key: "name", label: "Client name", type: "text", required: true },
            { key: "phone", label: "Phone", type: "text" },
            { key: "cadence", label: "Cadence", type: "select", options: ["Weekly", "Biweekly", "Monthly"] },
            { key: "notes", label: "Access notes", type: "textarea" },
          ],
        },
      ],
    },
    seedRows: {
      jobs: [
        { customer: "Oakridge Cafe", address: "412 Maple St", neighborhood: "Central", driver: "Sam", day: "Mon", status: "Scheduled" },
        { customer: "Cedar Dental", address: "89 Pine Ave", neighborhood: "North", driver: "Elena", day: "Tue", status: "Scheduled" },
      ],
      customers: [
        { name: "Oakridge Cafe", phone: "555-0102", cadence: "Weekly", notes: "Side gate code 4410" },
      ],
    },
    recommendedKpis: ["Jobs completed on time", "Technician utilization", "Repeat maintenance rate"],
  }),

  fintech_accounting: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Ledger`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "invoices",
          singular: "Invoice",
          plural: "Invoices",
          titleField: "client",
          statusField: "status",
          filterField: "status",
          fields: [
            { key: "client", label: "Client", type: "text", required: true },
            { key: "amount", label: "Amount ($)", type: "text", required: true },
            { key: "due_date", label: "Due date", type: "date" },
            { key: "status", label: "Status", type: "select", options: ["Draft", "Sent", "Paid", "Overdue"] },
          ],
        },
        {
          key: "expenses",
          singular: "Expense",
          plural: "Expenses",
          titleField: "vendor",
          statusField: "category",
          fields: [
            { key: "vendor", label: "Vendor", type: "text", required: true },
            { key: "category", label: "Category", type: "select", options: ["Software", "Payroll", "Marketing", "Ops"] },
            { key: "amount", label: "Amount ($)", type: "text", required: true },
            { key: "notes", label: "Memo", type: "textarea" },
          ],
        },
      ],
    },
    seedRows: {
      invoices: [
        { client: "Summit Retail", amount: "1250", due_date: "2026-12-15", status: "Sent" },
        { client: "Crest Manufacturing", amount: "2400", due_date: "2026-12-01", status: "Paid" },
      ],
      expenses: [
        { vendor: "Neon Postgres", category: "Software", amount: "19", notes: "Production database cluster" },
      ],
    },
    recommendedKpis: ["Days sales outstanding", "Month-end close time", "Net operating margin"],
  }),

  healthcare_clinic: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Clinic Ops`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "visits",
          singular: "Visit",
          plural: "Visits",
          titleField: "patient_ref",
          statusField: "status",
          filterField: "room",
          fields: [
            { key: "patient_ref", label: "Client / Ref", type: "text", required: true },
            { key: "practitioner", label: "Practitioner", type: "text", required: true },
            { key: "room", label: "Room", type: "select", options: ["Room A", "Room B", "Telehealth"] },
            { key: "day", label: "Day", type: "select", options: ["Mon", "Tue", "Wed", "Thu", "Fri"] },
            { key: "status", label: "Status", type: "select", options: ["Confirmed", "Checked In", "Completed"] },
          ],
        },
      ],
    },
    seedRows: {
      visits: [
        { patient_ref: "Case #1042", practitioner: "Dr. Patel", room: "Room A", day: "Mon", status: "Confirmed" },
        { patient_ref: "Case #1043", practitioner: "Dr. Kim", room: "Telehealth", day: "Tue", status: "Confirmed" },
      ],
    },
    recommendedKpis: ["No-show rate", "Intake completion before arrival", "Practitioner schedule fill"],
  }),

  ecommerce_dtc: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Storefront Ops`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "skus",
          singular: "SKU",
          plural: "SKUs",
          titleField: "title",
          statusField: "stock_status",
          filterField: "category",
          fields: [
            { key: "title", label: "Product name", type: "text", required: true },
            { key: "sku", label: "SKU code", type: "text", required: true },
            { key: "category", label: "Category", type: "select", options: ["Hero", "Bundle", "Accessory"] },
            { key: "stock_status", label: "Inventory", type: "select", options: ["In Stock", "Low Stock", "Reorder"] },
          ],
        },
      ],
    },
    seedRows: {
      skus: [
        { title: "Starter Kit", sku: "NS-100", category: "Hero", stock_status: "In Stock" },
        { title: "Refill Pack", sku: "NS-105", category: "Bundle", stock_status: "Low Stock" },
      ],
    },
    recommendedKpis: ["Repeat purchase rate", "Stockout incidents", "Average order value"],
  }),

  devtools_api: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Control Plane`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "endpoints",
          singular: "Endpoint",
          plural: "Endpoints",
          titleField: "name",
          statusField: "status",
          filterField: "environment",
          fields: [
            { key: "name", label: "Service", type: "text", required: true },
            { key: "environment", label: "Env", type: "select", options: ["Production", "Staging", "Preview"] },
            { key: "owner", label: "Maintainer", type: "text" },
            { key: "status", label: "Status", type: "select", options: ["Healthy", "Degraded", "Maintenance"] },
          ],
        },
      ],
    },
    seedRows: {
      endpoints: [
        { name: "Ingest API v1", environment: "Production", owner: "Platform", status: "Healthy" },
        { name: "Webhook Dispatcher", environment: "Production", owner: "Core", status: "Healthy" },
      ],
    },
    recommendedKpis: ["API p95 latency", "Webhook delivery success", "Active developer keys"],
  }),

  edtech_cohort: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Academy`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "cohorts",
          singular: "Cohort",
          plural: "Cohorts",
          titleField: "name",
          statusField: "status",
          fields: [
            { key: "name", label: "Cohort name", type: "text", required: true },
            { key: "mentor", label: "Lead mentor", type: "text", required: true },
            { key: "start_date", label: "Start date", type: "date" },
            { key: "status", label: "Status", type: "select", options: ["Enrolling", "In Progress", "Completed"] },
          ],
        },
      ],
    },
    seedRows: {
      cohorts: [
        { name: "Fall Foundations", mentor: "Jordan Lee", start_date: "2026-12-07", status: "Enrolling" },
      ],
    },
    recommendedKpis: ["Cohort completion rate", "Weekly milestone submission", "Learner NPS"],
  }),

  real_estate: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Portfolio`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "tickets",
          singular: "Work Order",
          plural: "Work Orders",
          titleField: "property",
          statusField: "status",
          filterField: "priority",
          printable: true,
          fields: [
            { key: "property", label: "Property", type: "text", required: true },
            { key: "issue", label: "Issue", type: "text", required: true },
            { key: "priority", label: "Priority", type: "select", options: ["Urgent", "Standard", "Routine"] },
            { key: "status", label: "Status", type: "select", options: ["Open", "Assigned", "Resolved"] },
          ],
        },
      ],
    },
    seedRows: {
      tickets: [
        { property: "220 Elm Unit 4B", issue: "HVAC filter replacement", priority: "Routine", status: "Open" },
      ],
    },
    recommendedKpis: ["Mean time to resolution", "Occupancy rate", "On-time lease renewals"],
  }),

  legal_compliance: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Compliance Vault`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "controls",
          singular: "Control",
          plural: "Controls",
          titleField: "title",
          statusField: "status",
          filterField: "framework",
          fields: [
            { key: "title", label: "Control", type: "text", required: true },
            { key: "framework", label: "Framework", type: "select", options: ["SOC 2", "GDPR", "HIPAA", "Internal"] },
            { key: "owner", label: "Owner", type: "text", required: true },
            { key: "status", label: "Status", type: "select", options: ["Verified", "In Review", "Gap"] },
          ],
        },
      ],
    },
    seedRows: {
      controls: [
        { title: "Access key rotation", framework: "SOC 2", owner: "Security", status: "Verified" },
      ],
    },
    recommendedKpis: ["Verified control coverage", "Mean matter turnaround", "Open audit exceptions"],
  }),

  logistics_dispatch: (c) => ({
    spec: {
      version: 1,
      productTitle: `${c.name} Freight Board`,
      oneLiner: c.idea.slice(0, 120),
      entities: [
        {
          key: "shipments",
          singular: "Shipment",
          plural: "Shipments",
          titleField: "reference",
          statusField: "status",
          filterField: "lane",
          printable: true,
          fields: [
            { key: "reference", label: "Load #", type: "text", required: true },
            { key: "lane", label: "Lane", type: "select", options: ["West", "Midwest", "South", "East"] },
            { key: "carrier", label: "Carrier", type: "text", required: true },
            { key: "status", label: "Status", type: "select", options: ["Booked", "In Transit", "Delivered", "Exception"] },
          ],
        },
      ],
    },
    seedRows: {
      shipments: [
        { reference: "LD-8812", lane: "West", carrier: "Pacific Freight", status: "In Transit" },
      ],
    },
    recommendedKpis: ["On-time pickup & delivery", "Detention incidents", "Exception resolution time"],
  }),
};

/** Generate a tailored ProductSpec + seed rows by classifying the company's vertical. */
export function buildVerticalProductBlueprint(company: Company): DomainSeedBundle {
  const { blueprint } = classifyCompanyVertical(company);
  const builder = ARCHETYPE_SPECS[blueprint.id] ?? ARCHETYPE_SPECS.b2b_saas;
  return builder(company);
}

/** Validate that a ProductSpec has unique entity keys, valid titleField references, and clean field keys. */
export function validateProductSpec(spec: ProductSpec): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!spec.productTitle.trim()) errors.push("productTitle cannot be empty");
  if (!spec.entities.length) errors.push("ProductSpec must define at least one entity");

  const seenEntities = new Set<string>();
  for (const ent of spec.entities) {
    if (!/^[a-z0-9_]+$/.test(ent.key)) {
      errors.push(`Invalid entity key "${ent.key}"`);
    }
    if (seenEntities.has(ent.key)) {
      errors.push(`Duplicate entity key "${ent.key}"`);
    }
    seenEntities.add(ent.key);
    validateEntity(ent, errors);
  }

  return { valid: errors.length === 0, errors };
}

function validateEntity(ent: SpecEntity, errors: string[]): void {
  const fieldKeys = new Set(ent.fields.map((f) => f.key));
  if (!fieldKeys.has(ent.titleField)) {
    errors.push(`Entity "${ent.key}" titleField "${ent.titleField}" is not in fields[]`);
  }
  if (ent.statusField && !fieldKeys.has(ent.statusField)) {
    errors.push(`Entity "${ent.key}" statusField "${ent.statusField}" is not in fields[]`);
  }
  if (ent.filterField && !fieldKeys.has(ent.filterField)) {
    errors.push(`Entity "${ent.key}" filterField "${ent.filterField}" is not in fields[]`);
  }
}
