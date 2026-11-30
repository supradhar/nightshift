/**
 * Runtime environment & deployment posture auditor checking security, database,
 * AI model, email, and billing variables without leaking secret values.
 */

export interface EnvCheckItem {
  key: string;
  category: "security" | "database" | "ai" | "email" | "billing";
  configured: boolean;
  severity: "critical" | "recommended" | "optional";
  detail: string;
}

export interface EnvDoctorReport {
  nodeEnv: string;
  productionReady: boolean;
  criticalMissing: string[];
  checks: EnvCheckItem[];
}

function isSet(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function runEnvDoctor(env: NodeJS.ProcessEnv = process.env): EnvDoctorReport {
  const nodeEnv = env.NODE_ENV || "development";
  const isProd = nodeEnv === "production";

  const has = (name: string) => Boolean(env[name]?.trim());

  const checks: EnvCheckItem[] = [
    {
      key: "ADMIN_PASSWORD",
      category: "security",
      configured: has("ADMIN_PASSWORD"),
      severity: isProd ? "critical" : "recommended",
      detail: has("ADMIN_PASSWORD")
        ? "Owner admin area is password-protected."
        : "Admin area (/admin, /workflows) is unlocked until ADMIN_PASSWORD is set.",
    },
    {
      key: "NIGHTSHIFT_ENCRYPTION_KEY",
      category: "security",
      configured: has("NIGHTSHIFT_ENCRYPTION_KEY"),
      severity: "recommended",
      detail: has("NIGHTSHIFT_ENCRYPTION_KEY")
        ? "Dedicated AES-256-GCM master key configured for encrypted secrets."
        : "Using ADMIN_PASSWORD or ephemeral dev secret for envelope encryption.",
    },
    {
      key: "PUBLIC_URL",
      category: "security",
      configured: has("PUBLIC_URL"),
      severity: isProd ? "recommended" : "optional",
      detail: has("PUBLIC_URL") ? "Stable public origin set for QR codes and links." : "Falls back to request host header.",
    },
    {
      key: "DATABASE_URL",
      category: "database",
      configured: has("DATABASE_URL"),
      severity: "optional",
      detail: has("DATABASE_URL")
        ? "Neon / PostgreSQL connection string configured."
        : "Running on local atomic JSON stores in ./data.",
    },
    {
      key: "AI_API_KEY / ANTHROPIC_API_KEY",
      category: "ai",
      configured: has("AI_API_KEY") || has("ANTHROPIC_API_KEY"),
      severity: "recommended",
      detail:
        has("AI_API_KEY") || has("ANTHROPIC_API_KEY")
          ? "Live AI model credentials configured."
          : "Nightshift agents run in structured draft mode until an AI key is set.",
    },
    {
      key: "RESEND_API_KEY / SMTP_HOST",
      category: "email",
      configured: has("RESEND_API_KEY") || has("SMTP_HOST"),
      severity: "optional",
      detail:
        has("RESEND_API_KEY") || has("SMTP_HOST")
          ? "Live outbound email transport configured."
          : "Emails log to the in-app Outbox / Sent folder (mock mode).",
    },
    {
      key: "STRIPE_SECRET_KEY / STRIPE_PAYMENT_LINK",
      category: "billing",
      configured: has("STRIPE_SECRET_KEY") || has("STRIPE_PAYMENT_LINK"),
      severity: "optional",
      detail:
        has("STRIPE_SECRET_KEY") || has("STRIPE_PAYMENT_LINK")
          ? "Stripe billing integration configured."
          : "Using local mock/self-checkout mode for testing.",
    },
  ];

  // Keep reference to isSet helper to avoid unused helper drift if extended.
  void isSet;

  const criticalMissing = checks.filter((c) => c.severity === "critical" && !c.configured).map((c) => c.key);
  return {
    nodeEnv,
    productionReady: criticalMissing.length === 0,
    criticalMissing,
    checks,
  };
}
