/**
 * Readability metrics (Flesch-Kincaid grade, reading ease, sentence pacing)
 * for Nightshift copy and TapReview communications.
 */

export interface ReadabilityReport {
  words: number;
  sentences: number;
  syllables: number;
  avgWordsPerSentence: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  label: "Very easy" | "Clear & accessible" | "Moderate" | "Dense";
}

export function estimateSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function analyzeReadability(text: string): ReadabilityReport {
  const clean = text.replace(/[#*_`>\[\]()]/g, " ").trim();
  const wordMatches = clean.match(/[a-zA-Z0-9'-]+/g) ?? [];
  const words = wordMatches.length;
  const sentenceMatches = clean.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const sentences = Math.max(1, sentenceMatches.length);
  const syllables = wordMatches.reduce((sum, w) => sum + estimateSyllables(w), 0);

  if (words === 0) {
    return {
      words: 0,
      sentences: 0,
      syllables: 0,
      avgWordsPerSentence: 0,
      fleschReadingEase: 100,
      fleschKincaidGrade: 0,
      label: "Very easy",
    };
  }

  const avgWps = words / sentences;
  const avgSpw = syllables / words;
  const ease = Math.max(0, Math.min(100, Number((206.835 - 1.015 * avgWps - 84.6 * avgSpw).toFixed(1))));
  const grade = Math.max(0, Number((0.39 * avgWps + 11.8 * avgSpw - 15.59).toFixed(1)));
  const label = ease >= 80 ? "Very easy" : ease >= 60 ? "Clear & accessible" : ease >= 40 ? "Moderate" : "Dense";

  return {
    words,
    sentences,
    syllables,
    avgWordsPerSentence: Number(avgWps.toFixed(1)),
    fleschReadingEase: ease,
    fleschKincaidGrade: grade,
    label,
  };
}
