export type ProductOrderStatus = "pending" | "mock_paid" | "paid" | "failed";

export interface WaitlistSignup {
  id: string;
  email: string;
  name: string;
  source: string;
  createdAt: string;
}

export interface ProductCustomer {
  id: string;
  email: string;
  name: string;
  passwordHash?: string;
  createdAt: string;
}

export interface ProductOrder {
  id: string;
  email: string;
  name: string;
  amountCents: number;
  currency: string;
  status: ProductOrderStatus;
  stripeSessionId?: string;
  createdAt: string;
  paidAt?: string;
}

export interface ProductEvent {
  id: string;
  kind: string;
  detail: string;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  title: string;
  detail: string;
  status: "open" | "done";
  label?: string;
  createdAt: string;
  updatedAt: string;
}

export type SpecFieldType = "text" | "textarea" | "select" | "date";

export interface SpecField {
  key: string;
  label: string;
  type: SpecFieldType;
  options?: string[];
  required?: boolean;
}

export interface SpecEntity {
  key: string;
  singular: string;
  plural: string;
  titleField: string;
  statusField?: string;
  filterField?: string;
  printable?: boolean;
  fields: SpecField[];
}

export interface ProductSpec {
  version: 1;
  productTitle: string;
  oneLiner: string;
  entities: SpecEntity[];
}

export interface ProductRecord {
  id: string;
  fields: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSession {
  token: string;
  customerId: string;
  createdAt: string;
}

export interface ProductChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
}

export interface ProductAssistant {
  id: string;
  name: string;
  role: string;
  instructions: string;
  lastOutput?: string;
  lastRunAt?: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface ProductBrand {
  primary: string;
  ink: string;
  paper: string;
  accent: string;
  font: string;
}

export interface ResearchSource {
  url: string;
  title: string;
  snippet: string;
  fetchedAt: string;
}

export interface CustomScreen {
  key: string;
  title: string;
  nav: string;
  why: string;
  html: string;
  taskId?: string;
  createdAt: string;
}

export type ProductFeatureId =
  | "search"
  | "calendar"
  | "analytics"
  | "csv_export"
  | "csv_import"
  | "bulk"
  | "assign"
  | "cluster"
  | "standing"
  | "reminders"
  | "load"
  | "chat"
  | "agents"
  | "knowledge";

export type BuildArea = "spec" | "schema" | "design" | "website" | "app" | "accounts" | "infra" | "improve";

export interface BuildTask {
  id: string;
  area: BuildArea;
  feature?: ProductFeatureId;
  custom?: boolean;
  title: string;
  detail: string;
  status: "open" | "done";
  createdAt: string;
  doneAt?: string;
  note?: string;
}

export interface CompanyPlan {
  name: string;
  priceCents: number;
  interval: "month";
}

export interface CompanyProduct {
  companyId: string;
  slug: string;
  provisionedAt: string;
  plan: CompanyPlan;
  waitlist: WaitlistSignup[];
  customers: ProductCustomer[];
  orders: ProductOrder[];
  workItems: WorkItem[];
  spec?: ProductSpec;
  brand?: ProductBrand;
  tables: Record<string, ProductRecord[]>;
  sessions: ProductSession[];
  buildTasks: BuildTask[];
  features: ProductFeatureId[];
  chats: ProductChatMessage[];
  assistants: ProductAssistant[];
  knowledge: KnowledgeArticle[];
  screens: CustomScreen[];
  researchSources: ResearchSource[];
  githubRepo?: string;
  events: ProductEvent[];
  lastHealthAt?: string;
  lastHealthOk?: boolean;
}

export interface StackHealth {
  ok: boolean;
  reason?: string;
  waitlist: number;
  customers: number;
  orders: number;
  paidCents: number;
  siteBytes: number;
}

export interface StackResource {
  key: "hosting" | "database" | "repository" | "email" | "payments" | "auth" | "admin";
  name: string;
  provider: string;
  status: "live" | "ready" | "needs_you";
  detail: string;
  href?: string;
}
