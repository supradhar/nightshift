/**
 * Markdown AST parser, Table of Contents extractor, reading-time estimator,
 * and XSS-safe HTML compiler for Nightshift reports and downloadable docs.
 */

export interface TocHeading {
  level: 1 | 2 | 3;
  text: string;
  anchor: string;
}

export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string; anchor: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "blockquote"; lines: string[] }
  | { type: "code"; lang: string; code: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "hr" };

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-") || "section"
  );
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHref(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:\/\/|\/|#)/i.test(trimmed)) return trimmed;
  return "#";
}

export function renderInlineMarkdown(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, href: string) => {
    const safeUrl = escapeHtml(sanitizeHref(href));
    return `<a href="${safeUrl}" rel="noopener noreferrer">${label}</a>`;
  });
  return out;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    const fence = trimmed.match(/^```([a-zA-Z0-9_-]*)$/);
    if (fence) {
      const lang = fence[1] ?? "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith("```")) {
        codeLines.push(lines[i]!);
        i++;
      }
      i++; // Skip closing fence.
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1]!.length as 1 | 2 | 3;
      const text = heading[2]!.trim();
      blocks.push({ type: "heading", level, text, anchor: slugifyHeading(text) });
      i++;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith(">")) {
        quoteLines.push(lines[i]!.trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    if (trimmed.includes("|") && i + 1 < lines.length && /^\|?[\s:|-]+\|?$/.test(lines[i + 1]!.trim())) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().includes("|")) {
        rows.push(splitTableRow(lines[i]!));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (/^(?:-|\*)\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const items: string[] = [];
      while (i < lines.length) {
        const t = lines[i]!.trim();
        const m = ordered ? t.match(/^\d+\.\s+(.+)$/) : t.match(/^(?:-|\*)\s+(.+)$/);
        if (!m) break;
        items.push(m[1]!);
        i++;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i]!.trim();
      if (!t || /^#{1,3}\s+/.test(t) || t.startsWith("```") || t.startsWith(">") || /^(?:-|\*|\d+\.)\s+/.test(t)) {
        break;
      }
      paraLines.push(t);
      i++;
    }
    if (paraLines.length) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    }
  }

  return blocks;
}

export function extractMarkdownToc(markdown: string): TocHeading[] {
  return parseMarkdownBlocks(markdown)
    .filter((b): b is Extract<MarkdownBlock, { type: "heading" }> => b.type === "heading")
    .map((b) => ({ level: b.level, text: b.text, anchor: b.anchor }));
}

export function estimateReadingTimeMinutes(markdown: string, wordsPerMinute = 200): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}

/** Compile Markdown to sanitized HTML suitable for email/print/static reports. */
export function renderMarkdownToSafeHtml(markdown: string): string {
  const blocks = parseMarkdownBlocks(markdown);
  const html: string[] = [];

  for (const b of blocks) {
    switch (b.type) {
      case "hr":
        html.push("<hr />");
        break;
      case "heading":
        html.push(`<h${b.level} id="${escapeHtml(b.anchor)}">${renderInlineMarkdown(b.text)}</h${b.level}>`);
        break;
      case "paragraph":
        html.push(`<p>${renderInlineMarkdown(b.text)}</p>`);
        break;
      case "blockquote":
        html.push(`<blockquote>${b.lines.map(renderInlineMarkdown).join("<br />")}</blockquote>`);
        break;
      case "code":
        html.push(`<pre><code class="language-${escapeHtml(b.lang)}">${escapeHtml(b.code)}</code></pre>`);
        break;
      case "list": {
        const tag = b.ordered ? "ol" : "ul";
        html.push(`<${tag}>${b.items.map((it) => `<li>${renderInlineMarkdown(it)}</li>`).join("")}</${tag}>`);
        break;
      }
      case "table": {
        const head = `<thead><tr>${b.headers.map((h) => `<th>${renderInlineMarkdown(h)}</th>`).join("")}</tr></thead>`;
        const body = `<tbody>${b.rows
          .map((r) => `<tr>${r.map((c) => `<td>${renderInlineMarkdown(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody>`;
        html.push(`<table>${head}${body}</table>`);
        break;
      }
    }
  }

  return html.join("\n");
}
