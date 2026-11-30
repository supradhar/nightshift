export const ADMIN_ROLES = ["owner", "operator", "analyst", "auditor"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_PERMISSIONS = [
  "workflow:read",
  "workflow:write",
  "workflow:run",
  "db:read",
  "db:migrate",
  "team:manage",
  "audit:read",
  "billing:read",
  "metrics:read",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];
