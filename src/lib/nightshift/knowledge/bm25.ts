/**
 * Zero-dependency BM25 full-text search index, suffix stemmer, snippet highlighter,
 * and cosine similarity engine for Nightshift company docs and knowledge bases.
 */

export interface SearchableDocument {
  id: string;
  title: string;
  body: string;
  kind?: string;
  tags?: string[];
  updatedAt?: string;
}

export interface SearchMatch {
  id: string;
  title: string;
  kind?: string;
  score: number;
  matchedTerms: string[];
  snippet: string;
}

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from",
  "has", "have", "he", "in", "is", "it", "its", "of", "on", "or", "that",
  "the", "to", "was", "were", "will", "with", "you", "your", "this", "we",
  "our", "they", "their", "not", "can", "all", "if", "so", "do", "does",
]);

/** Lightweight suffix stemmer normalizing common English inflections deterministically. */
export function stemWord(word: string): string {
  let w = word.toLowerCase();
  if (w.length <= 3) return w;
  if (w.endsWith("ies") && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith("ing") && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith("es") && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) w = w.slice(0, -1);
  if (w.endsWith("ly") && w.length > 4) w = w.slice(0, -2);
  return w;
}

export function tokenizeText(text: string, includeStopwords = false): string[] {
  const raw = text.toLowerCase().match(/[a-z0-9]{2,}/g);
  if (!raw) return [];
  const tokens: string[] = [];
  for (const word of raw) {
    if (!includeStopwords && STOPWORDS.has(word)) continue;
    tokens.push(stemWord(word));
  }
  return tokens;
}

interface IndexedEntry {
  doc: SearchableDocument;
  titleTokens: string[];
  bodyTokens: string[];
  tfBody: Map<string, number>;
  tfTitle: Map<string, number>;
  length: number;
}

export class Bm25Index {
  private readonly entries: IndexedEntry[] = [];
  private readonly df = new Map<string, number>();
  private avgDocLen = 0;

  constructor(
    docs: SearchableDocument[] = [],
    private readonly k1 = 1.5,
    private readonly b = 0.75,
  ) {
    if (docs.length) this.addAll(docs);
  }

  addAll(docs: SearchableDocument[]): void {
    for (const doc of docs) this.add(doc);
  }

  add(doc: SearchableDocument): void {
    const titleTokens = tokenizeText(`${doc.title} ${(doc.tags ?? []).join(" ")}`);
    const bodyTokens = tokenizeText(doc.body);
    const tfTitle = new Map<string, number>();
    const tfBody = new Map<string, number>();
    const uniqueTerms = new Set<string>();

    for (const t of titleTokens) {
      tfTitle.set(t, (tfTitle.get(t) ?? 0) + 1);
      uniqueTerms.add(t);
    }
    for (const t of bodyTokens) {
      tfBody.set(t, (tfBody.get(t) ?? 0) + 1);
      uniqueTerms.add(t);
    }
    for (const term of uniqueTerms) {
      this.df.set(term, (this.df.get(term) ?? 0) + 1);
    }

    this.entries.push({
      doc,
      titleTokens,
      bodyTokens,
      tfBody,
      tfTitle,
      length: Math.max(1, bodyTokens.length + titleTokens.length * 2),
    });

    const totalLen = this.entries.reduce((s, e) => s + e.length, 0);
    this.avgDocLen = totalLen / this.entries.length;
  }

  search(query: string, limit = 10): SearchMatch[] {
    const queryTerms = [...new Set(tokenizeText(query))];
    if (!queryTerms.length || !this.entries.length) return [];

    const totalDocs = this.entries.length;
    const rawPhrase = query.trim().toLowerCase();
    const results: SearchMatch[] = [];

    for (const entry of this.entries) {
      let score = 0;
      const matchedTerms: string[] = [];

      for (const term of queryTerms) {
        const docFreq = this.df.get(term) ?? 0;
        if (docFreq === 0) continue;
        const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
        const tf = (entry.tfBody.get(term) ?? 0) + (entry.tfTitle.get(term) ?? 0) * 2.5;
        if (tf <= 0) continue;

        const norm = 1 - this.b + this.b * (entry.length / Math.max(1, this.avgDocLen));
        const bm25 = idf * ((tf * (this.k1 + 1)) / (tf + this.k1 * norm));
        score += bm25;
        matchedTerms.push(term);
      }

      if (score <= 0) continue;

      if (rawPhrase.length >= 4) {
        const hay = `${entry.doc.title}\n${entry.doc.body}`.toLowerCase();
        if (hay.includes(rawPhrase)) score *= 1.35;
      }

      results.push({
        id: entry.doc.id,
        title: entry.doc.title,
        kind: entry.doc.kind,
        score: Number(score.toFixed(4)),
        matchedTerms,
        snippet: extractBestSnippet(entry.doc.body, queryTerms),
      });
    }

    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  size(): number {
    return this.entries.length;
  }
}

export function extractBestSnippet(body: string, queryTerms: string[], windowChars = 220): string {
  const clean = body.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= windowChars) return clean;

  const lower = clean.toLowerCase();
  let bestPos = -1;
  for (const term of queryTerms) {
    const idx = lower.indexOf(term);
    if (idx >= 0 && (bestPos === -1 || idx < bestPos)) {
      bestPos = idx;
    }
  }

  if (bestPos < 0) return `${clean.slice(0, windowChars)}…`;
  const start = Math.max(0, bestPos - Math.floor(windowChars / 3));
  const end = Math.min(clean.length, start + windowChars);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

/** Compute Jaccard + term-overlap similarity between two texts (0..1). */
export function textSimilarity(a: string, b: string): number {
  const setA = new Set(tokenizeText(a));
  const setB = new Set(tokenizeText(b));
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? Number((intersection / union).toFixed(4)) : 0;
}
