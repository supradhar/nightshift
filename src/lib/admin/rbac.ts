import { createJsonDb } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import {
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  type AdminPermission,
  type AdminRole,
} from "./roles";

export { ADMIN_PERMISSIONS, ADMIN_ROLES, type AdminPermission, type AdminRole };

/**
 * Multi-operator Role-Based Access Control (RBAC) for the FlowForge owner admin area.
 */

export const ROLE_PERMISSION_MATRIX: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  owner: new Set(ADMIN_PERMISSIONS),
  operator: new Set([
    "workflow:read",
    "workflow:write",
    "workflow:run",
    "db:read",
    "audit:read",
    "metrics:read",
  ]),
  analyst: new Set(["workflow:read", "db:read", "billing:read", "metrics:read"]),
  auditor: new Set(["workflow:read", "db:read", "audit:read", "metrics:read"]),
};

export interface AdminOperator {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  active: boolean;
  addedAt: string;
  lastActiveAt?: string;
}

interface TeamStoreShape {
  operators: AdminOperator[];
}

const teamDb = createJsonDb<TeamStoreShape>("admin-team.json", () => ({ operators: [] }));

export function roleHasPermission(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSION_MATRIX[role]?.has(permission) ?? false;
}

export function listRolePermissions(role: AdminRole): AdminPermission[] {
  return [...(ROLE_PERMISSION_MATRIX[role] ?? [])];
}

export const adminTeamStore = {
  async list(): Promise<AdminOperator[]> {
    const d = await teamDb.read();
    return [...d.operators].sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  },

  async upsertOperator(input: { email: string; name: string; role: AdminRole }): Promise<AdminOperator> {
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Invalid operator email address");
    }
    return teamDb.update((d) => {
      const existing = d.operators.find((o) => o.email === email);
      if (existing) {
        existing.name = input.name.trim() || existing.name;
        existing.role = input.role;
        existing.active = true;
        return existing;
      }
      const created: AdminOperator = {
        id: newId("op"),
        email,
        name: input.name.trim() || email.split("@")[0]!,
        role: input.role,
        active: true,
        addedAt: new Date().toISOString(),
      };
      d.operators.push(created);
      return created;
    });
  },

  async setRole(id: string, role: AdminRole): Promise<AdminOperator | null> {
    return teamDb.update((d) => {
      const op = d.operators.find((o) => o.id === id);
      if (!op) return null;
      op.role = role;
      return op;
    });
  },

  async toggleActive(id: string, active: boolean): Promise<AdminOperator | null> {
    return teamDb.update((d) => {
      const op = d.operators.find((o) => o.id === id);
      if (!op) return null;
      op.active = active;
      return op;
    });
  },

  async remove(id: string): Promise<boolean> {
    return teamDb.update((d) => {
      const before = d.operators.length;
      d.operators = d.operators.filter((o) => o.id !== id);
      return d.operators.length < before;
    });
  },
};
