import { readAllJsonSnapshots } from "@/lib/db/sync";
import { sha256Hex } from "./crypto";

/**
 * GDPR / Data-Subject Access Request (DSAR) portable JSON exporter and
 * PII anonymizer across TapReview and Nightshift collections.
 */

export interface DsarExportBundle {
  subjectEmail: string;
  subjectHash: string;
  exportedAt: string;
  tapreview: {
    user: { id: string; email: string; plan: string; createdAt: string } | null;
    locations: Array<{ id: string; name: string; slug: string; notifyEmail: string }>;
    feedbackSubmitted: Array<{ id: string; locationId: string; rating: number; message: string; ts: string }>;
  };
  nightshift: {
    companiesOwned: Array<{ id: string; slug: string; name: string; createdAt: string }>;
    leadMentions: Array<{ companySlug: string; name: string; email: string; source?: string }>;
    waitlistEntries: Array<{ productSlug: string; email: string; name: string; createdAt: string }>;
    customerProfiles: Array<{ productSlug: string; email: string; name: string; createdAt: string }>;
    orders: Array<{ productSlug: string; id: string; amountCents: number; status: string; createdAt: string }>;
  };
}

export async function exportDataSubjectBundle(rawEmail: string): Promise<DsarExportBundle> {
  const email = rawEmail.trim().toLowerCase();
  const snap = await readAllJsonSnapshots();

  const user = snap.reviews.users.find((u) => u.email.toLowerCase() === email) ?? null;
  const ownedLocations = user ? snap.reviews.locations.filter((l) => l.userId === user.id) : [];
  const feedbackSubmitted = snap.reviews.feedback.filter(
    (f) => f.contact.toLowerCase().includes(email),
  );

  const companiesOwned = user ? snap.nightshift.companies.filter((c) => c.userId === user.id) : [];
  const leadMentions: DsarExportBundle["nightshift"]["leadMentions"] = [];
  for (const c of snap.nightshift.companies) {
    for (const l of c.leads ?? []) {
      if (l.email.toLowerCase() === email) {
        leadMentions.push({ companySlug: c.slug, name: l.name, email: l.email, source: l.source });
      }
    }
  }

  const waitlistEntries: DsarExportBundle["nightshift"]["waitlistEntries"] = [];
  const customerProfiles: DsarExportBundle["nightshift"]["customerProfiles"] = [];
  const orders: DsarExportBundle["nightshift"]["orders"] = [];

  for (const p of snap.products) {
    for (const w of p.waitlist ?? []) {
      if (w.email.toLowerCase() === email) {
        waitlistEntries.push({ productSlug: p.slug, email: w.email, name: w.name, createdAt: w.createdAt });
      }
    }
    for (const cust of p.customers ?? []) {
      if (cust.email.toLowerCase() === email) {
        customerProfiles.push({ productSlug: p.slug, email: cust.email, name: cust.name, createdAt: cust.createdAt });
      }
    }
    for (const ord of p.orders ?? []) {
      if (ord.email.toLowerCase() === email) {
        orders.push({
          productSlug: p.slug,
          id: ord.id,
          amountCents: ord.amountCents,
          status: ord.status,
          createdAt: ord.createdAt,
        });
      }
    }
  }

  return {
    subjectEmail: email,
    subjectHash: sha256Hex(email),
    exportedAt: new Date().toISOString(),
    tapreview: {
      user: user ? { id: user.id, email: user.email, plan: user.plan, createdAt: user.createdAt } : null,
      locations: ownedLocations.map((l) => ({
        id: l.id,
        name: l.name,
        slug: l.slug,
        notifyEmail: l.notifyEmail,
      })),
      feedbackSubmitted: feedbackSubmitted.map((f) => ({
        id: f.id,
        locationId: f.locationId,
        rating: f.rating,
        message: f.message,
        ts: f.ts,
      })),
    },
    nightshift: {
      companiesOwned: companiesOwned.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        createdAt: c.createdAt,
      })),
      leadMentions,
      waitlistEntries,
      customerProfiles,
      orders,
    },
  };
}

/** Anonymize an email address deterministically while preserving analytics uniqueness. */
export function anonymizeEmail(email: string): string {
  const digest = sha256Hex(email.trim().toLowerCase()).slice(0, 12);
  return `redacted-${digest}@anonymized.invalid`;
}
