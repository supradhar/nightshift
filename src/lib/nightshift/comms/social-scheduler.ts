import type { SocialPlatform, SocialPost } from "@/lib/nightshift/types";

/**
 * Cross-platform social post formatter, X thread splitter, hashtag normalizer,
 * and optimal weekly publishing slot planner.
 */

export const PLATFORM_LIMITS: Record<SocialPlatform, { maxChars: number; maxHashtags: number }> = {
  x: { maxChars: 280, maxHashtags: 2 },
  linkedin: { maxChars: 3000, maxHashtags: 5 },
  instagram: { maxChars: 2200, maxHashtags: 12 },
  other: { maxChars: 1500, maxHashtags: 5 },
};

export interface FormattedSocialDraft {
  platform: SocialPlatform;
  parts: string[];
  charCounts: number[];
  hashtagCount: number;
  withinLimits: boolean;
}

function countHashtags(text: string): number {
  return (text.match(/(?:^|\s)#[a-zA-Z0-9_]+/g) ?? []).length;
}

/** Split long copy into numbered X posts <= 280 characters on sentence/word boundaries. */
export function splitIntoThread(text: string, maxChars = 280): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const words = clean.split(" ");
  const rawChunks: string[] = [];
  let current = "";
  const budget = maxChars - 8; // Reserve room for " (1/9)" suffix.

  for (const word of words) {
    if ((current ? `${current} ${word}` : word).length > budget) {
      if (current) rawChunks.push(current);
      current = word.slice(0, budget);
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) rawChunks.push(current);

  const total = rawChunks.length;
  return rawChunks.map((chunk, idx) => `${chunk} (${idx + 1}/${total})`);
}

export function formatForPlatform(platform: SocialPlatform, body: string): FormattedSocialDraft {
  const limits = PLATFORM_LIMITS[platform];
  const hashtagCount = countHashtags(body);

  if (platform === "x") {
    const parts = splitIntoThread(body, limits.maxChars);
    return {
      platform,
      parts,
      charCounts: parts.map((p) => p.length),
      hashtagCount,
      withinLimits: hashtagCount <= limits.maxHashtags && parts.every((p) => p.length <= limits.maxChars),
    };
  }

  const trimmed = body.trim();
  const clipped = trimmed.length > limits.maxChars ? `${trimmed.slice(0, limits.maxChars - 1)}…` : trimmed;
  return {
    platform,
    parts: [clipped],
    charCounts: [clipped.length],
    hashtagCount,
    withinLimits: trimmed.length <= limits.maxChars && hashtagCount <= limits.maxHashtags,
  };
}

/** Suggest balanced publishing slots across the upcoming week for queued social posts. */
export function scheduleSocialQueue(
  posts: SocialPost[],
  startFrom = new Date(),
): Array<{ postId: string; platform: SocialPlatform; suggestedUtc: string }> {
  const preferredHoursUtc: Record<SocialPlatform, number[]> = {
    x: [14, 17, 20],
    linkedin: [13, 15],
    instagram: [16, 19],
    other: [15],
  };

  const out: Array<{ postId: string; platform: SocialPlatform; suggestedUtc: string }> = [];
  const drafts = posts.filter((p) => p.status === "draft");

  drafts.forEach((post, idx) => {
    const dayOffset = Math.floor(idx / 2) + 1;
    const hours = preferredHoursUtc[post.platform] ?? [15];
    const hour = hours[idx % hours.length]!;
    const slot = new Date(startFrom.getTime() + dayOffset * 86_400_000);
    slot.setUTCHours(hour, 0, 0, 0);
    out.push({
      postId: post.id,
      platform: post.platform,
      suggestedUtc: slot.toISOString(),
    });
  });

  return out;
}
