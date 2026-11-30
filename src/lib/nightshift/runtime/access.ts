import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { companyApiKeys, type ApiKeyScope } from "./api-keys";
import type { Company } from "@/lib/nightshift/types";

/**
 * Shared authorization resolver for per-company runtime API routes.
 * Supports founder session, product customer session, or scoped Bearer API key.
 */

export interface RuntimeAccess {
  authorized: boolean;
  company: Company | null;
  actor: string;
  via: "founder" | "customer" | "api_key" | "none";
  reason?: string;
}

export async function resolveRuntimeAccess(
  request: Request,
  slug: string,
  requiredScope: ApiKeyScope = "read",
): Promise<RuntimeAccess> {
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) {
    return { authorized: false, company: null, actor: "anonymous", via: "none", reason: "Company not found" };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    const check = await companyApiKeys.verify(slug, token, requiredScope);
    if (check.valid && check.key) {
      return {
        authorized: true,
        company,
        actor: `apikey:${check.key.prefix}`,
        via: "api_key",
      };
    }
    return {
      authorized: false,
      company,
      actor: "anonymous",
      via: "none",
      reason: check.reason ?? "Invalid API key",
    };
  }

  const founder = await getCurrentUser();
  if (founder && founder.id === company.userId) {
    return {
      authorized: true,
      company,
      actor: founder.email,
      via: "founder",
    };
  }

  const customer = await getProductCustomer(slug);
  if (customer) {
    return {
      authorized: true,
      company,
      actor: customer.email,
      via: "customer",
    };
  }

  return {
    authorized: false,
    company,
    actor: "anonymous",
    via: "none",
    reason: "Authentication required",
  };
}
