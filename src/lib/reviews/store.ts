import { randomUUID } from "node:crypto";
import { createJsonDb } from "@/lib/json-db";
import type { Feedback, Location, LocationStats, ReviewEvent, Session, User } from "./types";

interface Shape {
  users: User[];
  sessions: Session[];
  locations: Location[];
  events: ReviewEvent[];
  feedback: Feedback[];
}

const db = createJsonDb<Shape>("tapreview.json", () => ({
  users: [],
  sessions: [],
  locations: [],
  events: [],
  feedback: [],
}));

const MAX_EVENTS = 50_000;

function now() {
  return new Date().toISOString();
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "business";
}

export const reviews = {
  // ---- users & sessions ----
  async findUserByEmail(email: string) {
    const d = await db.read();
    const e = email.trim().toLowerCase();
    return d.users.find((u) => u.email === e);
  },
  async getUser(id: string) {
    const d = await db.read();
    return d.users.find((u) => u.id === id);
  },
  async createUser(email: string, passwordHash: string): Promise<User> {
    return db.update((d) => {
      const user: User = {
        id: randomUUID(),
        email: email.trim().toLowerCase(),
        passwordHash,
        plan: "free",
        createdAt: now(),
      };
      d.users.push(user);
      return user;
    });
  },
  async updateUser(id: string, patch: Partial<User>) {
    return db.update((d) => {
      const u = d.users.find((x) => x.id === id);
      if (u) Object.assign(u, patch);
      return u;
    });
  },
  async findUserByStripeSubscription(subscriptionId: string) {
    const d = await db.read();
    return d.users.find((u) => u.stripeSubscriptionId === subscriptionId);
  },
  async findUserByStripeCustomer(customerId: string) {
    const d = await db.read();
    return d.users.find((u) => u.stripeCustomerId === customerId);
  },

  async createSession(userId: string, days = 30): Promise<Session> {
    return db.update((d) => {
      const s: Session = {
        token: randomUUID() + randomUUID().replace(/-/g, ""),
        userId,
        createdAt: now(),
        expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
      };
      d.sessions = d.sessions.filter((x) => x.expiresAt > now());
      d.sessions.push(s);
      return s;
    });
  },
  async getSession(token: string) {
    const d = await db.read();
    const s = d.sessions.find((x) => x.token === token);
    return s && s.expiresAt > now() ? s : undefined;
  },
  async deleteSession(token: string) {
    await db.update((d) => {
      d.sessions = d.sessions.filter((x) => x.token !== token);
    });
  },

  // ---- locations ----
  async listLocations(userId: string) {
    const d = await db.read();
    return d.locations.filter((l) => l.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async getLocation(id: string) {
    const d = await db.read();
    return d.locations.find((l) => l.id === id);
  },
  async getLocationBySlug(slug: string) {
    const d = await db.read();
    return d.locations.find((l) => l.slug === slug);
  },
  async createLocation(input: Omit<Location, "id" | "slug" | "createdAt">): Promise<Location> {
    return db.update((d) => {
      const base = slugify(input.name);
      let slug = base;
      while (d.locations.some((l) => l.slug === slug)) {
        slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
      }
      const loc: Location = { ...input, id: randomUUID(), slug, createdAt: now() };
      d.locations.push(loc);
      return loc;
    });
  },
  async updateLocation(id: string, patch: Partial<Omit<Location, "id" | "userId" | "slug" | "createdAt">>) {
    return db.update((d) => {
      const l = d.locations.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return l;
    });
  },
  async deleteLocation(id: string) {
    await db.update((d) => {
      d.locations = d.locations.filter((l) => l.id !== id);
      d.events = d.events.filter((e) => e.locationId !== id);
      d.feedback = d.feedback.filter((f) => f.locationId !== id);
    });
  },

  // ---- events & feedback ----
  async recordEvent(locationId: string, type: ReviewEvent["type"], rating?: number) {
    await db.update((d) => {
      d.events.push({ id: randomUUID(), locationId, type, rating, ts: now() });
      if (d.events.length > MAX_EVENTS) d.events = d.events.slice(-MAX_EVENTS);
    });
  },
  async addFeedback(input: Omit<Feedback, "id" | "ts" | "resolved">): Promise<Feedback> {
    return db.update((d) => {
      const f: Feedback = { ...input, id: randomUUID(), ts: now(), resolved: false };
      d.feedback.push(f);
      return f;
    });
  },
  async listFeedback(locationId: string) {
    const d = await db.read();
    return d.feedback.filter((f) => f.locationId === locationId).sort((a, b) => b.ts.localeCompare(a.ts));
  },
  async setFeedbackResolved(id: string, resolved: boolean) {
    await db.update((d) => {
      const f = d.feedback.find((x) => x.id === id);
      if (f) f.resolved = resolved;
    });
  },

  async stats(locationId: string): Promise<LocationStats> {
    const d = await db.read();
    const events = d.events.filter((e) => e.locationId === locationId);
    const since = Date.now() - 7 * 86_400_000;
    const distribution: LocationStats["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    let ratings = 0;
    for (const e of events) {
      if (e.type === "rating" && e.rating && e.rating >= 1 && e.rating <= 5) {
        distribution[e.rating as 1 | 2 | 3 | 4 | 5] += 1;
        sum += e.rating;
        ratings += 1;
      }
    }
    const recent = events.filter((e) => Date.parse(e.ts) >= since);
    return {
      views: events.filter((e) => e.type === "view").length,
      ratings,
      googleClicks: events.filter((e) => e.type === "google_click").length,
      feedback: d.feedback.filter((f) => f.locationId === locationId).length,
      average: ratings ? Math.round((sum / ratings) * 10) / 10 : null,
      distribution,
      last7d: {
        views: recent.filter((e) => e.type === "view").length,
        ratings: recent.filter((e) => e.type === "rating").length,
        googleClicks: recent.filter((e) => e.type === "google_click").length,
      },
    };
  },

  async overview() {
    const d = await db.read();
    return {
      users: d.users.length,
      pro: d.users.filter((u) => u.plan === "pro").length,
      locations: d.locations.length,
      ratings: d.events.filter((e) => e.type === "rating").length,
      googleClicks: d.events.filter((e) => e.type === "google_click").length,
    };
  },
};
