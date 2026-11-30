"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheckIcon, Trash2Icon, UserPlusIcon } from "lucide-react";
import { ADMIN_ROLES, type AdminPermission, type AdminRole } from "@/lib/admin/roles";
import type { AdminOperator } from "@/lib/admin/rbac";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TeamConsole({
  initialOperators,
  matrix,
}: {
  initialOperators: AdminOperator[];
  matrix: Record<AdminRole, AdminPermission[]>;
}) {
  const [operators, setOperators] = useState(initialOperators);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<AdminRole>("operator");
  const [busy, setBusy] = useState(false);

  async function addOperator(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, role }),
      });
      const data = (await res.json()) as { operator?: AdminOperator; error?: string };
      if (!res.ok || !data.operator) throw new Error(data.error ?? "Failed to save operator");
      setOperators((prev) => {
        const filtered = prev.filter((o) => o.id !== data.operator!.id);
        return [...filtered, data.operator!];
      });
      setEmail("");
      setName("");
      toast.success(`Saved operator ${data.operator.email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function updateRole(id: string, nextRole: AdminRole) {
    const res = await fetch("/api/admin/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role: nextRole }),
    });
    if (res.ok) {
      setOperators((prev) => prev.map((o) => (o.id === id ? { ...o, role: nextRole } : o)));
      toast.success("Role updated");
    }
  }

  async function removeOperator(id: string) {
    const res = await fetch(`/api/admin/team?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setOperators((prev) => prev.filter((o) => o.id !== id));
      toast.success("Operator removed");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlusIcon className="size-4" /> Add or update operator
          </CardTitle>
          <CardDescription>Assign least-privilege roles for FlowForge & Nightshift administration.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={addOperator} className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="op-email">Email</Label>
              <Input id="op-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="op-name">Name</Label>
              <Input id="op-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="op-role">Role</Label>
              <select
                id="op-role"
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Save operator
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Operators ({operators.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {operators.length === 0 ? (
            <p className="text-sm text-muted-foreground">No secondary operators configured yet.</p>
          ) : (
            operators.map((op) => (
              <div key={op.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
                <div>
                  <p className="font-medium">{op.name}</p>
                  <p className="text-xs text-muted-foreground">{op.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={op.role}
                    onChange={(e) => updateRole(op.id, e.target.value as AdminRole)}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {ADMIN_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <Button variant="ghost" size="sm" onClick={() => removeOperator(op.id)}>
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheckIcon className="size-4" /> Permission matrix
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {ADMIN_ROLES.map((r) => (
            <div key={r} className="rounded-xl border border-border p-3">
              <p className="font-medium capitalize">{r}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(matrix[r] ?? []).map((perm) => (
                  <Badge key={perm} variant="secondary" className="font-mono text-[11px]">
                    {perm}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
