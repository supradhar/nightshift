import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { updateCompany } from "@/lib/nightshift/actions";
import { aiLabel, aiMode } from "@/lib/nightshift/ai";
import { nightshift } from "@/lib/nightshift/store";
import { publicConnections } from "@/lib/nightshift/deliver";
import { CompanyForm } from "@/components/nightshift/company-form";
import { ConnectionsForm } from "@/components/nightshift/connections-form";
import { DeleteCompanyButton } from "@/components/nightshift/delete-company";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, company } = await loadOwnedCompany(slug);
  const saved = await nightshift.getConnections(user.id);
  const pub = publicConnections(saved);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
        <h2 className="font-semibold">Company brief</h2>
        <p className="mb-5 text-sm text-muted-foreground">The agents read this before every run. Sharper brief, sharper work.</p>
        <CompanyForm action={updateCompany} company={company} submitLabel="Save changes" />
      </section>

      <div className="grid gap-6">
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold">Status</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <Conn
              ok={aiMode() !== "draft"}
              label="AI model"
              value={aiLabel()}
              hint={aiMode() === "draft" ? "Draft mode — add an AI key on the server for model-written work." : "Used for every agent run on this server."}
            />
            <Conn ok={pub.resend || pub.smtp} label="Email" value={pub.resend ? "Resend" : pub.smtp ? "SMTP" : "Outbox only"} hint="Resend is the free Postmark equivalent. Waitlist and outreach still queue in Sent without a key." />
            <Conn ok={pub.social} label="Social webhook" value={pub.social ? "Connected" : "Workspace only"} hint="Posts publish in Workspace either way." />
            <Conn ok={pub.ads} label="Ads webhook" value={pub.ads ? "Connected" : "Workspace only"} hint="Campaigns launch in Workspace either way." />
            <p className="pt-2 text-xs text-muted-foreground">
              Hosting, database, checkout and the downloadable repo are on the{" "}
              <a className="underline-offset-4 hover:underline" href={`/nightshift/dashboard/${company.slug}/stack`}>
                Stack
              </a>{" "}
              tab.
            </p>
          </dl>
        </section>

        <section className="rounded-2xl border border-destructive/30 bg-card p-6">
          <h2 className="font-semibold">Delete company</h2>
          <p className="mt-1 text-sm text-muted-foreground">Removes the company, documents, tasks, leads, inbox, ledger and the provisioned product database. Cannot be undone.</p>
          <div className="mt-4">
            <DeleteCompanyButton companyId={company.id} name={company.name} />
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 lg:col-span-3">
        <h2 className="font-semibold">Connections</h2>
        <p className="mb-5 text-sm text-muted-foreground">
          Optional. The product works without these. Resend (3,000 emails/month free) is the Postmark-style send API Polsia used — waitlist welcomes and outreach go to real inboxes once a key is saved.
        </p>
        <ConnectionsForm initial={pub} companyId={company.id} />
      </section>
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
