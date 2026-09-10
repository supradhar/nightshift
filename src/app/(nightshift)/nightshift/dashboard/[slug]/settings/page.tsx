import { emailMode } from "@/lib/engine/email";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { deleteCompany, updateCompany } from "@/lib/nightshift/actions";
import { aiLabel, aiMode } from "@/lib/nightshift/ai";
import { CompanyForm } from "@/components/nightshift/company-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const social = Boolean(process.env.SOCIAL_WEBHOOK_URL);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
        <h2 className="font-semibold">Company brief</h2>
        <p className="mb-5 text-sm text-muted-foreground">The agents read this before every run. Sharper brief, sharper work.</p>
        <CompanyForm action={updateCompany} company={company} submitLabel="Save changes" />
      </section>

      <div className="grid gap-6">
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold">Connections</h2>
          <p className="text-sm text-muted-foreground">Set on the server as environment variables. Apply to every company.</p>
          <dl className="mt-4 grid gap-3 text-sm">
            <Conn ok={aiMode() !== "draft"} label="AI model" value={aiLabel()} hint="AI_API_KEY (+ AI_BASE_URL, AI_MODEL) or ANTHROPIC_API_KEY. Free keys: Groq, Gemini, OpenRouter." />
            <Conn ok={emailMode() === "smtp"} label="Email sending" value={emailMode() === "smtp" ? "SMTP connected" : "Not connected"} hint="SMTP_HOST, SMTP_USER, SMTP_PASS. Needed for outreach and the morning plan email." />
            <Conn ok={social} label="Social publishing" value={social ? "Webhook set" : "Not connected"} hint="SOCIAL_WEBHOOK_URL receives {company, posts[]} as JSON; point it at Zapier, Make, Buffer or your own script." />
          </dl>
        </section>

        <section className="rounded-2xl border border-destructive/30 bg-card p-6">
          <h2 className="font-semibold">Delete company</h2>
          <p className="mt-1 text-sm text-muted-foreground">Removes the company, its documents, tasks, leads, inbox and ledger. Cannot be undone.</p>
          <form action={deleteCompany} className="mt-4">
            <input type="hidden" name="id" value={company.id} />
            <Button type="submit" variant="destructive" size="sm">
              Delete {company.name}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}

function Conn({ ok, label, value, hint }: { ok: boolean; label: string; value: string; hint: string }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <dt className="font-medium">{label}</dt>
        <dd className={`flex items-center gap-1.5 text-xs ${ok ? "text-emerald-600" : "text-muted-foreground"}`}>
          <span className={`size-2 rounded-full ${ok ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
          {value}
        </dd>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
