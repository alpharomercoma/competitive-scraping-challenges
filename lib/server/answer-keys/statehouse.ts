import "server-only";
import { toPublicEntity, STATEHOUSE_PAGE_SIZE, ENTITY_TYPES, STATUSES, type Entity, type PublicEntity } from "../../statehouse";
import type { FieldSpec } from "../scoring";
import type { SearchCursor } from "../viewstate";
import { challengeCount } from "../scale";
import { recordRng, pick, companyName, personName, streetAddress, isoDate, EMAIL_DOMAINS } from "../synth";

/**
 * On-the-fly registry: every entity is generated deterministically from its
 * index, so the dataset scales to STATEHOUSE_COUNT (default 100k) with nothing
 * committed. The businessId encodes the index (reversible), so a detail lookup
 * regenerates the exact record. This is the reusable on-the-fly pattern.
 */

export const STATEHOUSE_ID_KEY = "businessId";
const ID_SUFFIXES = ["LLC", "INC", "CO", "GROUP", "LP"];

export function statehouseCount(): number {
  return challengeCount("statehouse");
}

/** businessId ↔ index (base36, reversible). */
function idFor(i: number): string {
  return `SH-${i.toString(36).toUpperCase().padStart(5, "0")}`;
}
export function indexFromBusinessId(id: string): number | null {
  const m = /^SH-([0-9A-Z]+)$/.exec(id);
  if (!m) return null;
  const n = parseInt(m[1], 36);
  return Number.isInteger(n) ? n : null;
}

/** Deterministically generate entity #i (stable for the life of the dataset). */
export function entity(i: number): Entity {
  const r = recordRng("statehouse", i);
  const name = `${companyName(r).toUpperCase()} ${pick(r, ID_SUFFIXES)}`;
  const type = pick(r, ENTITY_TYPES);
  const status = pick(r, STATUSES);
  const formationDate = isoDate(r, 1996, 2025);
  const { first, last } = personName(r);
  const principalAddress = streetAddress(r);
  const agentEmail = `${first}.${last}@${pick(r, EMAIL_DOMAINS)}`.toLowerCase();
  return { businessId: idFor(i), name, type, status, formationDate, registeredAgent: `${first} ${last}`, principalAddress, agentEmail };
}

export function getEntity(businessId: string): Entity | undefined {
  const i = indexFromBusinessId(businessId);
  if (i == null || i < 0 || i >= statehouseCount()) return undefined;
  return entity(i);
}

/** The full canonical dataset (used by the validator to score a submission). */
export function allEntities(): Entity[] {
  const n = statehouseCount();
  const out = new Array<Entity>(n);
  for (let i = 0; i < n; i++) out[i] = entity(i);
  return out;
}

export const STATEHOUSE_FIELDS: FieldSpec[] = [
  { key: "name", type: "fuzzy" },
  { key: "type", type: "exact" },
  { key: "status", type: "exact" },
  { key: "formationDate", type: "exact" },
  { key: "registeredAgent", type: "fuzzy" },
  { key: "principalAddress", type: "fuzzy" },
  { key: "agentEmail", type: "fuzzy" }, // OCR-only (runtime SVG)
];

function fieldValue(e: Entity, nameType: string): string {
  if (nameType === "Registered Agent") return e.registeredAgent;
  if (nameType === "Principal Name") return e.principalAddress;
  return e.name;
}

/** Matching indices for a search. Empty query = browse all (cheap: implicit). */
function matchIndices(q: string, searchType: string, nameType: string): { total: number; indices: number[] | null } {
  const n = statehouseCount();
  const needle = (q ?? "").trim().toLowerCase();
  if (!needle) return { total: n, indices: null }; // null = identity (i === index)
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const hay = fieldValue(entity(i), nameType).toLowerCase();
    const hit = searchType === "ExactMatch" ? hay === needle : searchType === "Contains" ? hay.includes(needle) : hay.startsWith(needle);
    if (hit) indices.push(i);
  }
  return { total: indices.length, indices };
}

export type EntityPage = { items: PublicEntity[]; page: number; pageSize: number; total: number; totalPages: number };

export function getStatehousePage(cursor: Pick<SearchCursor, "q" | "searchType" | "nameType" | "page">): EntityPage {
  const { total, indices } = matchIndices(cursor.q, cursor.searchType, cursor.nameType);
  const totalPages = Math.max(1, Math.ceil(total / STATEHOUSE_PAGE_SIZE));
  const p = Math.min(Math.max(1, cursor.page), totalPages);
  const start = (p - 1) * STATEHOUSE_PAGE_SIZE;
  const slice: PublicEntity[] = [];
  for (let k = start; k < Math.min(start + STATEHOUSE_PAGE_SIZE, total); k++) {
    const idx = indices ? indices[k] : k;
    slice.push(toPublicEntity(entity(idx)));
  }
  return { items: slice, page: p, pageSize: STATEHOUSE_PAGE_SIZE, total, totalPages };
}

export function countMatches(q: string, searchType: string, nameType: string): number {
  return matchIndices(q, searchType, nameType).total;
}
