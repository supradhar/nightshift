/**
 * RFC-4180 CSV parser and serializer with spreadsheet formula-injection protection.
 */

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/** Neutralize spreadsheet formula triggers so exported CSVs are safe to open in Excel/Sheets. */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  const safe = FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** Serialize an array of objects or rows into an RFC-4180 CSV document. */
export function serializeCsv(
  headers: string[],
  rows: Array<object | unknown[]>,
  options: { includeBom?: boolean } = {},
): string {
  const lines: string[] = [headers.map(sanitizeCsvCell).join(",")];
  for (const row of rows) {
    if (Array.isArray(row)) {
      lines.push(row.map(sanitizeCsvCell).join(","));
    } else {
      const rec = row as Record<string, unknown>;
      lines.push(headers.map((h) => sanitizeCsvCell(rec[h])).join(","));
    }
  }
  const body = `${lines.join("\r\n")}\r\n`;
  return options.includeBom ? `\uFEFF${body}` : body;
}

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
}

/** Parse RFC-4180 CSV text, handling quoted fields, escaped quotes, and embedded newlines. */
export function parseCsv(input: string, options: { maxRows?: number; normalizeHeaders?: boolean } = {}): ParsedCsv {
  const text = input.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
      if (options.maxRows && records.length > options.maxRows) break;
    } else if (ch === "\n") {
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
      if (options.maxRows && records.length > options.maxRows) break;
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    records.push(row);
  }

  const nonEmpty = records.filter((r) => r.some((v) => v.trim().length > 0));
  if (!nonEmpty.length) {
    return { headers: [], rows: [], rawRows: [] };
  }

  const rawHeaders = nonEmpty[0].map((h) => h.trim());
  const headers = options.normalizeHeaders
    ? rawHeaders.map((h) =>
        h
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, ""),
      )
    : rawHeaders;

  const dataRows = nonEmpty.slice(1);
  const mapped: Record<string, string>[] = dataRows.map((cells) => {
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c] || `col_${c + 1}`;
      obj[key] = (cells[c] ?? "").trim();
    }
    return obj;
  });

  return { headers, rows: mapped, rawRows: dataRows };
}
