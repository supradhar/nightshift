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
