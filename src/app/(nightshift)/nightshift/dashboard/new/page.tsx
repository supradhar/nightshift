import type { Metadata } from "next";
import { createCompany } from "@/lib/nightshift/actions";
import { aiMode } from "@/lib/nightshift/ai";
import { requireNightshiftUser } from "@/lib/nightshift/page-helpers";
import { CompanyForm } from "@/components/nightshift/company-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New company" };

export default async function NewCompanyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireNightshiftUser("/nightshift/dashboard/new");
  const sp = await searchParams;
  const first = sp.first === "1";

  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{first ? "Start your first company" : "New company"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One sentence is enough. The moment you save, the CEO writes the mission, the researchers map the market, the
          Engineer publishes a landing page and you get your first morning plan. It takes a minute or two.
        </p>
      </div>

      {aiMode() === "draft" && (
        <Alert>
          <AlertTitle>Draft mode: no AI key configured yet</AlertTitle>
          <AlertDescription>
            Agents will produce structured drafts built from your brief. Add <code>AI_API_KEY</code> (OpenAI, Groq, OpenRouter,
            Gemini) or <code>ANTHROPIC_API_KEY</code> to the environment to get model-written work. Groq and Gemini offer free keys.
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-2xl border border-border bg-card p-6">
        <CompanyForm action={createCompany} submitLabel="Create company and start the agents" />
      </div>
    </div>
  );
}
