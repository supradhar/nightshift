import { AGENTS, type AgentContext } from "@/lib/nightshift/agents";
import type { AgentKey, Company, CompanyDocument } from "@/lib/nightshift/types";
import { buildAgentContextSections, composeBudgetedPrompt } from "./context-budget";
import { checkContractCompliance, composeStructuredContractPrompt } from "@/lib/nightshift/orchestration/prompt-templates";
import { evaluateDocument, type DocumentEvaluation } from "./evaluator";

/**
 * Zero-credit sandbox dry-runner for Nightshift agents: previews context budgets,
 * structured contracts, and draft quality scores before calling a live LLM.
 */

export interface AgentSandboxPreview {
  agent: AgentKey;
  agentName: string;
  role: string;
  promptTokens: number;
  includedContextSections: string[];
  truncatedSections: string[];
  droppedSections: string[];
  contractPrompt: string;
  draftPreview: string;
  draftEvaluation: DocumentEvaluation;
  contractCheck: { compliant: boolean; missingSections: string[]; wordCount: number };
}

export function previewAgentRun(
  agentKey: AgentKey,
  company: Company,
  docs: CompanyDocument[],
  recent: string[] = [],
  tokenBudget = 5500,
): AgentSandboxPreview {
  const def = AGENTS.find((a) => a.key === agentKey);
  if (!def) throw new Error(`Unknown agent "${agentKey}"`);

  const ctx: AgentContext = {
    company,
    docs,
    dateLabel: new Date().toISOString().slice(0, 10),
    recent,
  };

  const rawPrompt = def.prompt(ctx);
  const sections = buildAgentContextSections(company, docs, recent, rawPrompt);
  const budgeted = composeBudgetedPrompt(sections, tokenBudget);
  const draft = def.draft(ctx);
  const syntheticDoc: CompanyDocument = {
    id: `preview_${agentKey}`,
    companyId: company.id,
    agent: agentKey,
    kind: def.document,
    title: `${def.name} Preview`,
    content: draft,
    createdAt: new Date().toISOString(),
  };

  return {
    agent: agentKey,
    agentName: def.name,
    role: def.role,
    promptTokens: budgeted.estimatedTokens,
    includedContextSections: budgeted.includedIds,
    truncatedSections: budgeted.truncatedIds,
    droppedSections: budgeted.droppedIds,
    contractPrompt: composeStructuredContractPrompt(agentKey, company),
    draftPreview: draft,
    draftEvaluation: evaluateDocument(syntheticDoc, company),
    contractCheck: checkContractCompliance(agentKey, draft),
  };
}
