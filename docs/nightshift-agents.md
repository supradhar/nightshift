# Nightshift Agents & Intelligence Guide

Nightshift orchestrates nine specialized agents (`ceo`, `research`, `competitors`, `social`, `outreach`, `support`, `ads`, `finance`, `engineer`) plus deterministic intelligence, safety, and evaluation layers.

## Vertical Blueprints (`src/lib/nightshift/playbooks/verticals.ts`)

Every company brief is classified into one of 10 industry blueprints (`b2b_saas`, `local_services`, `fintech_accounting`, `healthcare_clinic`, `ecommerce_dtc`, `devtools_api`, `edtech_cohort`, `real_estate`, `legal_compliance`, `logistics_dispatch`) providing:
- Target LTV:CAC, churn ceiling, gross margin, and payback benchmarks
- Recommended starter/pro price points
- Vertical-specific compliance checklists
- Recommended `ProductSpec` entities and onboarding milestones

## Quality Evaluation & Contracts

- **Rubric Evaluator (`src/lib/nightshift/intelligence/evaluator.ts`):** Scores every deliverable `0–100` (`A`–`F`) on heading structure, scannable lists, word budget, company specificity, citation URLs, spam-trigger avoidance, and financial math completeness.
- **Sandbox Dry-Runner (`src/lib/nightshift/intelligence/sandbox-runner.ts`):** Previews token allocation, contract compliance, and persona resonance at `/nightshift/dashboard/[slug]/sandbox` without consuming credits.

## Guardrails (`src/lib/nightshift/intelligence/guardrails.ts`)

1. **Secret Scrubbing:** Detects and redacts Stripe (`sk_live_`), GitHub (`ghp_`), Resend (`re_`), Neon (`napi_`), OpenAI (`sk-`), and AWS (`AKIA`) tokens before persistence.
2. **Prompt-Injection Filtering:** Sanitizes untrusted web research snippets before they enter agent context windows.
3. **Outreach Compliance:** Enforces recipient email validity, suppression lists (`email` or `@domain`), spam-subject warnings, and opt-out footers.
