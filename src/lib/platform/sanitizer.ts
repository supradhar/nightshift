/**
 * Input sanitization helpers for filenames, slugs, control characters,
 * HTML fragments, and E.164 phone numbers.
 */

export function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export function sanitizeFilename(rawName: string, fallback = "download"): string {
  const base = rawName
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/\.\.+/g, ".")
    .trim()
    .slice(0, 120);
  return base || fallback;
}

export function sanitizeSlug(raw: string, fallback = "item"): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return slug || fallback;
}

/** Strip dangerous tags, inline event handlers, and javascript: URIs from HTML fragments. */
export function sanitizeHtmlFragment(html: string): string {
  return html
    .replace(/<\s*(?:script|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\s*\/\s*(?:script|iframe|object|embed|style|link|meta)\s*>/gi, "")
    .replace(/<\s*(?:script|iframe|object|embed|link|meta)[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, '$1="#"');
}

export function normalizePhoneE164(raw: string, defaultCountryCode = "1"): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return null;
  if (digits.startsWith("+")) {
    const clean = digits.slice(1).replace(/\D/g, "");
    return clean.length >= 8 && clean.length <= 15 ? `+${clean}` : null;
  }
  const onlyDigits = digits.replace(/\D/g, "");
  if (onlyDigits.length === 10 && defaultCountryCode === "1") {
    return `+1${onlyDigits}`;
  }
  if (onlyDigits.length >= 8 && onlyDigits.length <= 15) {
    return `+${onlyDigits}`;
  }
  return null;
}
