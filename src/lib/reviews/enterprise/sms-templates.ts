/**
 * Multi-industry SMS review-request templates and GSM-7 / UCS-2 SMS segment calculator.
 */

export interface SmsSegmentInfo {
  encoding: "GSM-7" | "UCS-2";
  characters: number;
  segments: number;
  maxPerSegment: number;
}

const GSM7_RE =
  /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€\s]*$/;

/** Calculate exact SMS carrier segment count based on GSM-7 (160/153) vs UCS-2 (70/67) encoding. */
export function calculateSmsSegments(message: string): SmsSegmentInfo {
  const isGsm = GSM7_RE.test(message);
  const encoding = isGsm ? "GSM-7" : "UCS-2";
  const singleLimit = isGsm ? 160 : 70;
  const multiLimit = isGsm ? 153 : 67;
  const characters = message.length;

  if (characters === 0) {
    return { encoding, characters: 0, segments: 0, maxPerSegment: singleLimit };
  }
  const segments = characters <= singleLimit ? 1 : Math.ceil(characters / multiLimit);
  return { encoding, characters, segments, maxPerSegment: segments === 1 ? singleLimit : multiLimit };
}

export const INDUSTRY_SMS_SCRIPTS: Record<string, string> = {
  clinic: "Hi {{customerName}}, thanks for visiting {{businessName}} today! Tap a star to share quick feedback: {{link}}",
  restaurant: "Thanks for dining with {{businessName}}! How was your meal? Tap a star in 10s: {{link}}",
  home_service: "Hi {{customerName}}, {{businessName}} just wrapped up your service call. Mind tapping a star on how we did? {{link}}",
  salon: "Loved seeing you at {{businessName}} today! Quick 1-tap feedback helps our stylists: {{link}}",
  auto: "Your vehicle is ready from {{businessName}}! Share how your service went in 10 seconds: {{link}}",
};

export function renderSmsScript(
  industryKey: keyof typeof INDUSTRY_SMS_SCRIPTS,
  vars: { customerName?: string; businessName: string; link: string },
): { text: string; segments: SmsSegmentInfo } {
  const tpl = INDUSTRY_SMS_SCRIPTS[industryKey] ?? INDUSTRY_SMS_SCRIPTS.home_service!;
  const text = tpl
    .replace(/\{\{customerName\}\}/g, vars.customerName?.trim() || "there")
    .replace(/\{\{businessName\}\}/g, vars.businessName.trim())
    .replace(/\{\{link\}\}/g, vars.link.trim());
  return { text, segments: calculateSmsSegments(text) };
}
