/**
 * Customer workspace role-based permissions for `/c/[slug]/app/*`.
 */

export type ProductMemberRole = "admin" | "member" | "viewer";

export type ProductAction =
  | "records:read"
  | "records:write"
  | "records:delete"
  | "billing:manage"
  | "webhooks:manage"
  | "settings:manage";

const MATRIX: Record<ProductMemberRole, ReadonlySet<ProductAction>> = {
  admin: new Set([
    "records:read",
    "records:write",
    "records:delete",
    "billing:manage",
    "webhooks:manage",
    "settings:manage",
  ]),
  member: new Set(["records:read", "records:write"]),
  viewer: new Set(["records:read"]),
};

export function canPerformProductAction(role: ProductMemberRole, action: ProductAction): boolean {
  return MATRIX[role]?.has(action) ?? false;
}

export function listAllowedActions(role: ProductMemberRole): ProductAction[] {
  return [...(MATRIX[role] ?? [])];
}
