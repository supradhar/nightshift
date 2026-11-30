import { parseCsv } from "@/lib/platform/csv";
import { newId } from "@/lib/nightshift/ids";
import type { ProductRecord, SpecEntity } from "./types";

/**
 * Intelligent CSV-to-ProductEntity importer with automatic header mapping,
 * select-option validation, and title-based deduplication.
 */

export interface EntityImportRowError {
  rowNumber: number;
  reason: string;
}

export interface EntityImportResult {
  mappedHeaders: Record<string, string>;
  imported: ProductRecord[];
  skippedDuplicates: number;
  errors: EntityImportRowError[];
}

function normalizeKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

/** Auto-match CSV column headers to SpecEntity fields by key or label similarity. */
export function inferEntityColumnMapping(csvHeaders: string[], entity: SpecEntity): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const csvCol of csvHeaders) {
    const norm = normalizeKey(csvCol);
    const exact = entity.fields.find((f) => normalizeKey(f.key) === norm || normalizeKey(f.label) === norm);
    if (exact) {
      mapping[csvCol] = exact.key;
      continue;
    }
    const partial = entity.fields.find(
      (f) => norm.includes(normalizeKey(f.key)) || normalizeKey(f.key).includes(norm),
    );
    if (partial) {
      mapping[csvCol] = partial.key;
    }
  }
  return mapping;
}

export function importCsvIntoEntity(
  csvText: string,
  entity: SpecEntity,
  existingRecords: ProductRecord[] = [],
  explicitMapping?: Record<string, string>,
): EntityImportResult {
  const parsed = parseCsv(csvText, { normalizeHeaders: false, maxRows: 2000 });
  const mappedHeaders = explicitMapping ?? inferEntityColumnMapping(parsed.headers, entity);

  const existingTitles = new Set(
    existingRecords.map((r) => (r.fields[entity.titleField] ?? "").trim().toLowerCase()).filter(Boolean),
  );

  const imported: ProductRecord[] = [];
  const errors: EntityImportRowError[] = [];
  let skippedDuplicates = 0;

  parsed.rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const fields: Record<string, string> = {};

    for (const [csvCol, entityKey] of Object.entries(mappedHeaders)) {
      fields[entityKey] = (row[csvCol] ?? "").trim();
    }

    const titleVal = (fields[entity.titleField] ?? "").trim();
    if (!titleVal) {
      errors.push({ rowNumber, reason: `Missing required title field "${entity.titleField}"` });
      return;
    }

    if (existingTitles.has(titleVal.toLowerCase())) {
      skippedDuplicates += 1;
      return;
    }

    let missingRequired: string | null = null;
    for (const fieldDef of entity.fields) {
      const val = (fields[fieldDef.key] ?? "").trim();
      if (fieldDef.required && !val) {
        missingRequired = fieldDef.label;
        break;
      }
      if (fieldDef.type === "select" && val && fieldDef.options?.length) {
        const matched = fieldDef.options.find((opt) => opt.toLowerCase() === val.toLowerCase());
        if (matched) fields[fieldDef.key] = matched;
      }
    }

    if (missingRequired) {
      errors.push({ rowNumber, reason: `Missing required field "${missingRequired}"` });
      return;
    }

    existingTitles.add(titleVal.toLowerCase());
    const now = new Date().toISOString();
    imported.push({
      id: newId("rec"),
      fields,
      createdAt: now,
      updatedAt: now,
    });
  });

  return {
    mappedHeaders,
    imported,
    skippedDuplicates,
    errors,
  };
}
