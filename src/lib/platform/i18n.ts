/**
 * Locale-aware currency, compact numbers, pluralization, and UI dictionary resolver.
 */

export const SUPPORTED_LOCALES = ["en-US", "en-GB", "es", "fr", "de"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const MESSAGES: Record<SupportedLocale, Record<string, string>> = {
  "en-US": {
    "nav.dashboard": "Dashboard",
    "nav.analytics": "Analytics",
    "nav.workflows": "Workflows",
    "nav.billing": "Billing",
    "review.prompt": "How was your experience today?",
    "review.google_cta": "Share on Google",
    "review.private_cta": "Send private feedback",
    "nightshift.running": "Agents running",
    "nightshift.idle": "Ready for next cycle",
  },
  "en-GB": {
    "nav.dashboard": "Dashboard",
    "nav.analytics": "Analytics",
    "nav.workflows": "Workflows",
    "nav.billing": "Billing",
    "review.prompt": "How was your visit today?",
    "review.google_cta": "Leave a Google review",
    "review.private_cta": "Send private feedback",
    "nightshift.running": "Agents running",
    "nightshift.idle": "Ready for next cycle",
  },
  es: {
    "nav.dashboard": "Panel",
    "nav.analytics": "Analítica",
    "nav.workflows": "Flujos",
    "nav.billing": "Facturación",
    "review.prompt": "¿Cómo fue tu experiencia hoy?",
    "review.google_cta": "Compartir en Google",
    "review.private_cta": "Enviar comentario privado",
    "nightshift.running": "Agentes ejecutándose",
    "nightshift.idle": "Listo para el siguiente ciclo",
  },
  fr: {
    "nav.dashboard": "Tableau de bord",
    "nav.analytics": "Analyses",
    "nav.workflows": "Automatisations",
    "nav.billing": "Facturation",
    "review.prompt": "Comment s'est passée votre visite ?",
    "review.google_cta": "Publier sur Google",
    "review.private_cta": "Envoyer un avis privé",
    "nightshift.running": "Agents en cours",
    "nightshift.idle": "Prêt pour le prochain cycle",
  },
  de: {
    "nav.dashboard": "Übersicht",
    "nav.analytics": "Analysen",
    "nav.workflows": "Workflows",
    "nav.billing": "Abrechnung",
    "review.prompt": "Wie war Ihr Besuch heute?",
    "review.google_cta": "Auf Google teilen",
    "review.private_cta": "Privates Feedback senden",
    "nightshift.running": "Agenten aktiv",
    "nightshift.idle": "Bereit für den nächsten Zyklus",
  },
};

export function resolveLocale(acceptLanguage: string | null | undefined): SupportedLocale {
  if (!acceptLanguage) return "en-US";
  const parts = acceptLanguage.split(",").map((p) => p.split(";")[0]!.trim().toLowerCase());
  for (const tag of parts) {
    const exact = SUPPORTED_LOCALES.find((l) => l.toLowerCase() === tag);
    if (exact) return exact;
    const base = tag.split("-")[0]!;
    const partial = SUPPORTED_LOCALES.find((l) => l.toLowerCase().startsWith(base));
    if (partial) return partial;
  }
  return "en-US";
}

export function t(key: string, locale: SupportedLocale = "en-US"): string {
  return MESSAGES[locale]?.[key] ?? MESSAGES["en-US"][key] ?? key;
}

export function formatCurrency(amount: number, currency = "USD", locale: SupportedLocale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

export function formatCompactNumber(value: number, locale: SupportedLocale = "en-US"): string {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
