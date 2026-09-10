export type Plan = "free" | "pro";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  plan: Plan;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  createdAt: string;
}

export interface Session {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface Location {
  id: string;
  userId: string;
  slug: string;
  name: string;
  googleReviewUrl: string;
  /** Short line shown under the business name on the rating page. */
  tagline: string;
  accent: string;
  /** Where low-rating feedback alerts are sent (Pro). */
  notifyEmail: string;
  createdAt: string;
}

export type EventType = "view" | "rating" | "google_click";

export interface ReviewEvent {
  id: string;
  locationId: string;
  type: EventType;
  rating?: number;
  /** Where the customer came from: qr, sms, email, receipt, or a custom tag. */
  src?: string;
  ts: string;
}

export const SOURCE_LABELS: Record<string, string> = {
  qr: "QR code",
  sms: "Text message",
  email: "Email",
  receipt: "Receipt",
  link: "Direct link",
};

export interface Feedback {
  id: string;
  locationId: string;
  rating: number;
  message: string;
  name: string;
  contact: string;
  ts: string;
  resolved: boolean;
}

export interface LocationStats {
  views: number;
  ratings: number;
  googleClicks: number;
  feedback: number;
  average: number | null;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  last7d: { views: number; ratings: number; googleClicks: number };
  bySource: { src: string; views: number; ratings: number; googleClicks: number }[];
}

export const PLAN_LIMITS: Record<Plan, { locations: number; branding: boolean; alerts: boolean }> = {
  free: { locations: 1, branding: true, alerts: false },
  pro: { locations: 10, branding: false, alerts: true },
};

export const PRO_PRICE = "$19";
