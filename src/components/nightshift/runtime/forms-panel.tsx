"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { IntakeFormDefinition, IntakeSubmission } from "@/lib/nightshift/runtime/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function FormsPanel({
  slug,
  initialForms,
  initialSubmissions,
}: {
  slug: string;
  initialForms: IntakeFormDefinition[];
  initialSubmissions: IntakeSubmission[];
}) {
  const [forms] = useState(initialForms);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const activeForm = forms[0];
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!activeForm) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/c/${slug}/forms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", formId: activeForm.id, values }),
      });
      const data = (await res.json()) as {
        submission?: IntakeSubmission;
        errors?: Record<string, string>;
        error?: string;
      };
      if (!res.ok || !data.submission) {
        const msg = data.errors ? Object.values(data.errors).join("; ") : data.error ?? "Submit failed";
        throw new Error(msg);
      }
      setSubmissions((prev) => [data.submission!, ...prev]);
      setValues({});
      toast.success("Form submission recorded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      {activeForm && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>{activeForm.title}</CardTitle>
              <CardDescription>{activeForm.description}</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<a href={`/api/c/${slug}/forms?format=csv&formId=${activeForm.id}`} />}
            >
              Export CSV
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitForm} className="space-y-4">
              {activeForm.fields.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label htmlFor={`f-${field.key}`}>
                    {field.label} {field.required ? "*" : ""}
                  </Label>
                  {field.type === "textarea" ? (
                    <Textarea
                      id={`f-${field.key}`}
                      value={values[field.key] ?? ""}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      required={field.required}
                    />
                  ) : field.type === "select" ? (
                    <select
                      id={`f-${field.key}`}
                      value={values[field.key] ?? ""}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      required={field.required}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">Select…</option>
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      id={`f-${field.key}`}
                      type={field.type === "email" ? "email" : field.type === "number" ? "number" : "text"}
                      value={values[field.key] ?? ""}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      required={field.required}
                    />
                  )}
                </div>
              ))}
              <Button type="submit" disabled={busy}>
                Submit intake
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent submissions ({submissions.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {submissions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No submissions yet.</p>
          ) : (
            submissions.slice(0, 20).map((s) => (
              <div key={s.id} className="rounded-xl border border-border p-3 text-xs">
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">{s.id}</Badge>
                  <span className="text-muted-foreground">{s.submittedAt}</span>
                </div>
                <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-muted-foreground">
                  {JSON.stringify(s.values, null, 2)}
                </pre>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
