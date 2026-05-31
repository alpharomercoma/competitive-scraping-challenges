import "server-only";
import { distance } from "fastest-levenshtein";

/**
 * Scoring engine: compares a participant's scraped data against the hidden
 * canonical dataset. Exact fields must match; text fields use normalized
 * fuzzy matching so imperfect OCR still earns partial credit.
 */

const DEFAULT_FUZZY_THRESHOLD = 0.85;

export type FieldSpec =
  | { key: string; type: "exact" | "number"; weight?: number }
  | { key: string; type: "fuzzy"; weight?: number; threshold?: number };

export type RecordScore = {
  matched: boolean;
  score: number; // weighted [0,1]
  fields: Record<string, number>; // per-field [0,1]
};

export type DatasetScore = {
  completeness: number; // primary [0,1]
  accuracy: number; // mean fuzzy similarity over matched text fields [0,1]
  matchedRecords: number;
  expectedRecords: number;
  perRecord: Record<string, RecordScore>;
};

/** Resolve a possibly-dotted key path against an object (e.g. "a.b.c"). */
function getPath(obj: Record<string, unknown> | undefined, key: string): unknown {
  if (!obj) return undefined;
  if (!key.includes(".")) return obj[key];
  let cur: unknown = obj;
  for (const part of key.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function norm(v: unknown): string {
  return String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function numeric(v: unknown): string {
  return String(v ?? "").replace(/[^0-9.]/g, "");
}

export function normalizedSimilarity(a: string, b: string): number {
  const na = norm(a);
  const nb = norm(b);
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen === 0) return 1;
  return 1 - distance(na, nb) / maxLen;
}

function fieldScore(spec: FieldSpec, expected: unknown, actual: unknown): number {
  // Sparse/incomplete records: an empty ground-truth field is "correct" only if
  // the submission also leaves it empty (don't penalize, don't reward invention).
  if (norm(expected) === "") return norm(actual) === "" ? 1 : 0;
  switch (spec.type) {
    case "exact":
      return norm(expected) === norm(actual) ? 1 : 0;
    case "number": {
      const e = numeric(expected);
      const a = numeric(actual);
      return e !== "" && e === a ? 1 : 0;
    }
    case "fuzzy": {
      const sim = normalizedSimilarity(String(expected ?? ""), String(actual ?? ""));
      const threshold = spec.threshold ?? DEFAULT_FUZZY_THRESHOLD;
      return sim >= threshold ? sim : 0;
    }
  }
}

export function scoreRecord(
  expected: Record<string, unknown>,
  actual: Record<string, unknown> | undefined,
  fields: FieldSpec[]
): RecordScore {
  const perField: Record<string, number> = {};
  let earned = 0;
  let total = 0;
  for (const spec of fields) {
    const weight = spec.weight ?? 1;
    const s = actual ? fieldScore(spec, getPath(expected, spec.key), getPath(actual, spec.key)) : 0;
    perField[spec.key] = s;
    earned += s * weight;
    total += weight;
  }
  return {
    matched: actual !== undefined,
    score: total === 0 ? 0 : earned / total,
    fields: perField,
  };
}

export function scoreDataset(
  expected: Record<string, unknown>[],
  actual: Record<string, unknown>[],
  idKey: string,
  fields: FieldSpec[]
): DatasetScore {
  const byId = new Map<string, Record<string, unknown>>();
  for (const rec of actual) byId.set(norm(rec[idKey]), rec);

  const perRecord: Record<string, RecordScore> = {};
  let scoreSum = 0;
  let matchedRecords = 0;

  const fuzzyKeys = fields.filter((f) => f.type === "fuzzy").map((f) => f.key);
  let fuzzySum = 0;
  let fuzzyCount = 0;

  for (const exp of expected) {
    const id = norm(exp[idKey]);
    const match = byId.get(id);
    const rs = scoreRecord(exp, match, fields);
    perRecord[id] = rs;
    scoreSum += rs.score;
    if (rs.matched) {
      matchedRecords++;
      for (const k of fuzzyKeys) {
        fuzzySum += normalizedSimilarity(String(getPath(exp, k) ?? ""), String(getPath(match!, k) ?? ""));
        fuzzyCount++;
      }
    }
  }

  return {
    completeness: expected.length === 0 ? 1 : scoreSum / expected.length,
    accuracy: fuzzyCount === 0 ? (matchedRecords > 0 ? 1 : 0) : fuzzySum / fuzzyCount,
    matchedRecords,
    expectedRecords: expected.length,
    perRecord,
  };
}
