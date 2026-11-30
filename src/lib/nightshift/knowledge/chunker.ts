import { estimateTokens } from "@/lib/nightshift/intelligence/context-budget";
import { Bm25Index, type SearchMatch } from "./bm25";

/**
 * Heading-aware Markdown semantic chunker and retrieval helper for
 * uploaded founder brief files and agent knowledge bases.
 */

export interface TextChunk {
  id: string;
  sourceId: string;
  sourceTitle: string;
  heading: string;
  index: number;
  text: string;
  tokens: number;
}

export interface ChunkOptions {
  maxTokensPerChunk?: number;
  overlapParagraphs?: number;
}

interface MarkdownSection {
  heading: string;
  paragraphs: string[];
}

function splitMarkdownSections(markdown: string, defaultHeading: string): MarkdownSection[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: MarkdownSection[] = [];
  let currentHeading = defaultHeading;
  let buffer: string[] = [];

  const flush = () => {
    const raw = buffer.join("\n").trim();
    if (!raw) return;
    const paragraphs = raw
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paragraphs.length) {
      sections.push({ heading: currentHeading, paragraphs });
    }
    buffer = [];
  };

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flush();
      currentHeading = headingMatch[1]!.trim();
    } else {
      buffer.push(line);
    }
  }
  flush();

  return sections;
}

/** Split a Markdown or plain-text document into heading-tagged chunks within token limits. */
export function chunkDocument(
  sourceId: string,
  sourceTitle: string,
  content: string,
  options: ChunkOptions = {},
): TextChunk[] {
  const maxTokens = Math.max(80, options.maxTokensPerChunk ?? 320);
  const overlap = Math.max(0, options.overlapParagraphs ?? 1);
  const sections = splitMarkdownSections(content, sourceTitle);
  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const sec of sections) {
    let currentParas: string[] = [];
    let currentTokens = 0;

    for (const para of sec.paragraphs) {
      const pTokens = estimateTokens(para);
      if (currentParas.length > 0 && currentTokens + pTokens > maxTokens) {
        const text = currentParas.join("\n\n");
        chunks.push({
          id: `${sourceId}#${chunkIndex}`,
          sourceId,
          sourceTitle,
          heading: sec.heading,
          index: chunkIndex++,
          text,
          tokens: estimateTokens(text),
        });
        currentParas = overlap > 0 ? currentParas.slice(-overlap) : [];
        currentTokens = estimateTokens(currentParas.join("\n\n"));
      }
      currentParas.push(para);
      currentTokens += pTokens;
    }

    if (currentParas.length > 0) {
      const text = currentParas.join("\n\n");
      chunks.push({
        id: `${sourceId}#${chunkIndex}`,
        sourceId,
        sourceTitle,
        heading: sec.heading,
        index: chunkIndex++,
        text,
        tokens: estimateTokens(text),
      });
    }
  }

  return chunks;
}

/** Retrieve the highest-scoring chunks across multiple documents using BM25. */
export function retrieveRelevantChunks(
  chunks: TextChunk[],
  query: string,
  limit = 6,
): Array<TextChunk & { score: number; matchedTerms: string[] }> {
  const index = new Bm25Index(
    chunks.map((c) => ({
      id: c.id,
      title: `${c.sourceTitle} — ${c.heading}`,
      body: c.text,
      kind: c.sourceId,
    })),
  );

  const byId = new Map(chunks.map((c) => [c.id, c]));
  const hits: SearchMatch[] = index.search(query, limit);
  const out: Array<TextChunk & { score: number; matchedTerms: string[] }> = [];

  for (const hit of hits) {
    const chunk = byId.get(hit.id);
    if (chunk) {
      out.push({ ...chunk, score: hit.score, matchedTerms: hit.matchedTerms });
    }
  }
  return out;
}
