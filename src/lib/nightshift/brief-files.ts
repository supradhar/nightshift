import JSZip from "jszip";
import { newId } from "./ids";
import type { BriefFile } from "./types";

export const BRIEF_ACCEPT =
  ".txt,.md,.markdown,.csv,.json,.html,.htm,.rtf,.pdf,.docx,.doc,.xml,.log,.tsv,.yaml,.yml";

const MAX_FILES = 20;
const MAX_BYTES = 12 * 1024 * 1024;
const MAX_STORED_CHARS = 400_000;

const TEXT_NAMES = /\.(txt|md|markdown|csv|tsv|json|html|htm|rtf|xml|log|ya?ml|csv)$/i;

export async function extractBriefFiles(fd: FormData): Promise<{ files: BriefFile[] } | { error: string }> {
  const raw = fd.getAll("briefs").filter((v): v is File => v instanceof File && v.size > 0);
  if (!raw.length) return { files: [] };
  if (raw.length > MAX_FILES) return { error: `Upload at most ${MAX_FILES} documents at a time.` };

  const out: BriefFile[] = [];
  for (const file of raw) {
    if (file.size > MAX_BYTES) return { error: `${file.name} is larger than 12 MB.` };
    try {
      const text = (await fileToText(file)).trim();
      if (!text) return { error: `Could not read text from ${file.name}. Try PDF, Word (.docx), Markdown or a text file.` };
      out.push({
        id: newId(),
        name: file.name.slice(0, 180),
        mime: file.type || guessMime(file.name),
        size: file.size,
        text: text.length > MAX_STORED_CHARS ? `${text.slice(0, MAX_STORED_CHARS)}\n\n[Truncated for storage; original was ${text.length.toLocaleString()} characters.]` : text,
        uploadedAt: new Date().toISOString(),
      });
    } catch (err) {
      return { error: `${file.name}: ${err instanceof Error ? err.message : "could not be read"}.` };
    }
  }
  return { files: out };
}

function guessMime(name: string) {
  if (name.toLowerCase().endsWith(".pdf")) return "application/pdf";
  if (name.toLowerCase().endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "application/octet-stream";
}

async function fileToText(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const name = file.name.toLowerCase();

  if (name.endsWith(".pdf") || file.type === "application/pdf") return pdfToText(buf);
  if (name.endsWith(".docx")) return docxToText(buf);
  if (name.endsWith(".doc")) {
    throw new Error("Old .doc files are not supported — save as .docx, PDF or .txt");
  }
  if (TEXT_NAMES.test(name) || file.type.startsWith("text/") || file.type === "application/json") {
    return new TextDecoder("utf-8", { fatal: false }).decode(buf);
  }
  // Last resort: if it looks like UTF-8 text, keep it.
  const asText = new TextDecoder("utf-8", { fatal: false }).decode(buf);
  const replacement = (asText.match(/\uFFFD/g) ?? []).length;
  if (asText.trim() && replacement / Math.max(asText.length, 1) < 0.02) return asText;
  throw new Error("unsupported file type");
}

async function pdfToText(buf: Uint8Array): Promise<string> {
  const { extractText } = await import("unpdf");
  const { text } = await extractText(buf, { mergePages: true });
  const joined = Array.isArray(text) ? text.join("\n\n") : text;
  if (!joined?.trim()) throw new Error("this PDF has no extractable text (it may be scanned images)");
  return joined;
}

async function docxToText(buf: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("not a valid .docx file");
  return xml
    .replace(/<w:p[^>]*>/g, "\n")
    .replace(/<w:tab[^/]*\/>/g, "\t")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
