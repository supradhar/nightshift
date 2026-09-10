import { Fragment, type ReactNode } from "react";
import { CopyButton } from "@/components/copy-button";

/**
 * Small, dependency-free Markdown renderer for agent output. Supports headings, paragraphs,
 * bullet and numbered lists, tables, fenced code blocks (with a copy button), bold, italics,
 * inline code and links. Everything is rendered through React, so model output cannot inject HTML.
 */
export function Markdown({ content, className = "" }: { content: string; className?: string }) {
  const blocks = parseBlocks(content);
  return <div className={`grid gap-3 text-[15px] leading-relaxed ${className}`}>{blocks.map((b, i) => renderBlock(b, i))}</div>;
}

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "code"; text: string }
  | { type: "table"; rows: string[][] }
  | { type: "quote"; text: string };

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (line.startsWith("```")) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
      i += 1;
      blocks.push({ type: "code", text: buf.join("\n") });
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      blocks.push({ type: "heading", level: h[1].length, text: h[2] });
      i += 1;
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i += 1;
      }
      blocks.push({ type: "table", rows });
      continue;
    }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        while (i < lines.length && !lines[i].trim()) i += 1;
        if (i >= lines.length) break;
        const nextOrdered = /^\s*\d+[.)]\s+/.test(lines[i]);
        const nextBullet = /^\s*[-*•]\s+/.test(lines[i]);
        if (ordered ? !nextOrdered : !nextBullet) break;
        let item = lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, "");
        i += 1;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
          item += ` ${lines[i++].trim()}`;
        }
        items.push(item);
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    if (line.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) buf.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push({ type: "quote", text: buf.join(" ") });
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|\||>|\s*([-*•]|\d+[.)])\s+)/.test(lines[i])) buf.push(lines[i++].trim());
    blocks.push({ type: "paragraph", text: buf.join(" ") });
  }
  return blocks;
}

function renderBlock(b: Block, key: number): ReactNode {
  switch (b.type) {
    case "heading": {
      const cls =
        b.level === 1
          ? "text-2xl font-semibold tracking-tight"
          : b.level === 2
            ? "mt-3 text-lg font-semibold tracking-tight"
            : "mt-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground";
      const Tag = (`h${Math.min(b.level, 4)}` as "h1" | "h2" | "h3" | "h4");
      return (
        <Tag key={key} className={cls}>
          {inline(b.text)}
        </Tag>
      );
    }
    case "paragraph":
      return <p key={key}>{inline(b.text)}</p>;
    case "quote":
      return (
        <blockquote key={key} className="border-l-2 border-border pl-4 text-muted-foreground italic">
          {inline(b.text)}
        </blockquote>
      );
    case "list":
      return b.ordered ? (
        <ol key={key} className="space-y-1.5 pl-0">
          {b.items.map((it, j) => (
            <li key={j} className="flex gap-2">
              <span className="w-5 shrink-0 font-medium tabular-nums">{j + 1}.</span>
              <span className="min-w-0">{inline(it)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <ul key={key} className="space-y-1.5 pl-0">
          {b.items.map((it, j) => (
            <li key={j} className="flex gap-2">
              <span className="w-5 shrink-0 text-muted-foreground">•</span>
              <span className="min-w-0">{inline(it)}</span>
            </li>
          ))}
        </ul>
      );
    case "code":
      return (
        <div key={key} className="group relative">
          <pre className="overflow-x-auto rounded-xl border border-border bg-muted/50 p-4 pr-28 text-sm whitespace-pre-wrap">{b.text}</pre>
          <div className="absolute top-2 right-2">
            <CopyButton text={b.text} />
          </div>
        </div>
      );
    case "table": {
      const [head, ...body] = b.rows;
      return (
        <div key={key} className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            {head && (
              <thead className="bg-muted/50 text-left">
                <tr>{head.map((c, j) => <th key={j} className="px-3 py-2 font-medium">{inline(c)}</th>)}</tr>
              </thead>
            )}
            <tbody>
              {body.map((row, r) => (
                <tr key={r} className="border-t border-border">
                  {row.map((c, j) => <td key={j} className="px-3 py-2 align-top">{inline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:|\/)[^)\s]+\)|\*[^*\s][^*]*\*)/g;

function inline(text: string): ReactNode {
  const parts = text.split(INLINE_RE);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="rounded bg-muted px-1 py-0.5 text-[13px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4">
          {link[1]}
        </a>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
