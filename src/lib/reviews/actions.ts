"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { reviews } from "./store";
import { clearSessionCookie, getCurrentUser, hashPassword, setSessionCookie, verifyPassword } from "./auth";
import { PLAN_LIMITS } from "./types";
import { sendEmail } from "@/lib/engine/email";
import { getBaseUrl } from "@/lib/base-url";

export type FormState = { error?: string; ok?: boolean; message?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACCENTS = new Set(["indigo", "emerald", "rose", "amber", "sky", "slate"]);

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function safeNext(v: string) {
  return v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}

export async function signup(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (await reviews.findUserByEmail(email)) return { error: "An account with that email already exists. Log in instead." };

  const user = await reviews.createUser(email, hashPassword(password));
  const session = await reviews.createSession(user.id);
  await setSessionCookie(session.token);
  const next = str(fd, "next");
  redirect(next ? safeNext(next) : "/dashboard/locations/new?welcome=1");
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const user = await reviews.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "Email or password is incorrect." };
  }
  const session = await reviews.createSession(user.id);
  await setSessionCookie(session.token);
  redirect(safeNext(str(fd, "next")));
}

export async function logout() {
  await clearSessionCookie();
  redirect("/");
}

export type ResetRequestState = FormState & { devLink?: string };

export async function requestPasswordReset(_prev: ResetRequestState, fd: FormData): Promise<ResetRequestState> {
  const email = str(fd, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };

  // Always report success so the form cannot be used to check which emails have accounts.
  const user = await reviews.findUserByEmail(email);
  if (!user) return { ok: true };

  const reset = await reviews.createPasswordReset(user.id);
  const link = `${await getBaseUrl()}/reset/${reset.token}`;
  const result = await sendEmail({
    to: user.email,
    subject: "Reset your TapReview password",
    text: `Someone asked to reset the password for ${user.email}.\n\nIf that was you, open this link within the next hour:\n${link}\n\nIf not, you can ignore this email — nothing has changed.`,
  }).catch(() => ({ mode: "mock" as const }));

  if (result.mode === "mock") {
    console.log(`[tapreview] password reset link for ${user.email}: ${link}`);
    if (process.env.NODE_ENV !== "production") return { ok: true, devLink: link };
  }
  return { ok: true };
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const token = str(fd, "token");
  const password = str(fd, "password");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const reset = await reviews.consumePasswordReset(token);
  if (!reset) return { error: "This reset link has expired or was already used. Request a new one." };

  await reviews.updateUser(reset.userId, { passwordHash: hashPassword(password) });
  await reviews.deleteUserSessions(reset.userId);
  const session = await reviews.createSession(reset.userId);
  await setSessionCookie(session.token);
  redirect("/dashboard?reset=1");
}

function normalizeGoogleUrl(raw: string): string | null {
  let url = raw.trim();
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const u = new URL(url);
    if (!/(^|\.)(google\.[a-z.]+|g\.page|goo\.gl|maps\.app\.goo\.gl)$/i.test(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function locationFields(fd: FormData) {
  const name = str(fd, "name");
  const googleReviewUrl = normalizeGoogleUrl(str(fd, "googleReviewUrl"));
  const tagline = str(fd, "tagline").slice(0, 120);
  const accent = ACCENTS.has(str(fd, "accent")) ? str(fd, "accent") : "indigo";
  const notifyEmail = str(fd, "notifyEmail").toLowerCase();

  if (name.length < 2) return { error: "Business name is required." } as const;
  if (name.length > 80) return { error: "Business name must be 80 characters or fewer." } as const;
  if (!googleReviewUrl) {
    return {
      error: "Paste your Google review link. It usually looks like https://g.page/r/.../review or a google.com/maps link.",
    } as const;
  }
  if (notifyEmail && !EMAIL_RE.test(notifyEmail)) return { error: "Alert email is not valid." } as const;
  return { value: { name, googleReviewUrl, tagline, accent, notifyEmail } } as const;
}

export async function createLocation(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const existing = await reviews.listLocations(user.id);
  const limit = PLAN_LIMITS[user.plan].locations;
  if (existing.length >= limit) {
    return {
      error:
        user.plan === "free"
          ? "The free plan includes one location. Upgrade to Pro to add more."
          : `Your plan allows ${limit} locations.`,
    };
  }
  const parsed = locationFields(fd);
  if ("error" in parsed) return { error: parsed.error };
  const loc = await reviews.createLocation({ userId: user.id, ...parsed.value });
  redirect(`/dashboard/locations/${loc.id}?created=1`);
}

export async function updateLocation(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = str(fd, "id");
  const loc = await reviews.getLocation(id);
  if (!loc || loc.userId !== user.id) return { error: "Location not found." };
  const parsed = locationFields(fd);
  if ("error" in parsed) return { error: parsed.error };
  await reviews.updateLocation(id, parsed.value);
  revalidatePath(`/dashboard/locations/${id}`);
  return { ok: true };
}

export async function deleteLocation(fd: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = str(fd, "id");
  const loc = await reviews.getLocation(id);
  if (loc && loc.userId === user.id) await reviews.deleteLocation(id);
  redirect("/dashboard");
}

export async function toggleFeedbackResolved(fd: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = str(fd, "id");
  const locationId = str(fd, "locationId");
  const resolved = str(fd, "resolved") === "true";
  const loc = await reviews.getLocation(locationId);
  if (!loc || loc.userId !== user.id) return;
  const items = await reviews.listFeedback(locationId);
  if (items.some((f) => f.id === id)) await reviews.setFeedbackResolved(id, resolved);
  revalidatePath(`/dashboard/locations/${locationId}`);
}
