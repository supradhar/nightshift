import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "@/lib/reviews/auth";
import { newId } from "@/lib/nightshift/ids";
import { isValidEmail, normalizeEmail, productStore } from "./store";
import type { ProductCustomer } from "./types";

const COOKIE = "ns_app";

export async function registerCustomer(slug: string, input: { email: string; name?: string; password: string }) {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { error: "Enter a valid email." } as const;
  if (input.password.trim().length < 8) return { error: "Password must be at least 8 characters." } as const;
  const name = (input.name ?? "").trim().slice(0, 80);
  return productStore.update(slug, (p) => {
    let customer = p.customers.find((c) => c.email === email);
    if (customer?.passwordHash) return { error: "That email already has an account. Sign in." } as const;
    if (!customer) {
      customer = { id: newId(), email, name, createdAt: new Date().toISOString(), passwordHash: hashPassword(input.password) };
      p.customers.unshift(customer);
    } else {
      customer.passwordHash = hashPassword(input.password);
      if (name) customer.name = name;
    }
    p.events.unshift({ id: newId(), kind: "account", detail: `${email} created a product login`, createdAt: new Date().toISOString() });
    const token = randomBytes(24).toString("hex");
    p.sessions.unshift({ token, customerId: customer.id, createdAt: new Date().toISOString() });
    return { customer, token };
  });
}

export async function loginCustomer(slug: string, input: { email: string; password: string }) {
  const email = normalizeEmail(input.email);
  const product = await productStore.get(slug);
  const customer = product?.customers.find((c) => c.email === email);
  if (!customer?.passwordHash || !verifyPassword(input.password, customer.passwordHash)) {
    return { error: "Email or password is wrong." } as const;
  }
  const token = randomBytes(24).toString("hex");
  await productStore.update(slug, (p) => {
    p.sessions.unshift({ token, customerId: customer.id, createdAt: new Date().toISOString() });
  });
  return { customer, token };
}

export async function setProductSession(slug: string, token: string) {
  const jar = await cookies();
  jar.set(COOKIE, `${slug}:${token}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearProductSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getProductCustomer(slug: string): Promise<ProductCustomer | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const [cookieSlug, token] = raw.split(":");
  if (cookieSlug !== slug || !token) return null;
  const product = await productStore.get(slug);
  const session = product?.sessions.find((s) => s.token === token);
  if (!session) return null;
  return product?.customers.find((c) => c.id === session.customerId) ?? null;
}

export async function logoutProduct(slug: string) {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  const token = raw?.split(":")[1];
  if (token) {
    await productStore.update(slug, (p) => {
      p.sessions = p.sessions.filter((s) => s.token !== token);
    });
  }
  await clearProductSession();
}
