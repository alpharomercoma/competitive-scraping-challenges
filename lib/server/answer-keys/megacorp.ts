import "server-only";
import rawListings from "../../../data/megacorp.json";
import { toPublic, PAGE_SIZE, type Listing, type PublicListing } from "../../megacorp";
import { RESTRICTED_REGION } from "../../geo";
import type { FieldSpec } from "../scoring";

/**
 * Canonical ground truth for Site 1. Server-only — never imported into a client
 * bundle. The public API and the job pages derive a REDACTED view (no salary /
 * email) from this; those three fields live only in the OCR images.
 */

export const MEGACORP_LISTINGS = rawListings as Listing[];
export const MEGACORP_ID_KEY = "uuid";

/** Fields scored on submission. OCR-only fields are salaryMin/Max + email. */
export const MEGACORP_FIELDS: FieldSpec[] = [
  { key: "title", type: "fuzzy" },
  { key: "department", type: "exact" },
  { key: "region", type: "exact" },
  { key: "level", type: "exact" },
  { key: "employmentType", type: "exact" },
  { key: "location", type: "fuzzy" },
  { key: "postedAt", type: "exact" },
  { key: "salaryMin", type: "number" }, // OCR
  { key: "salaryMax", type: "number" }, // OCR
  { key: "recruiterEmail", type: "fuzzy" }, // OCR
];

export function getListing(uuid: string): Listing | undefined {
  return MEGACORP_LISTINGS.find((l) => l.uuid === uuid);
}

export type ListingPage = {
  items: PublicListing[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  region: string | null;
};

/**
 * Redacted, filtered, paginated view served by the public API. The "all
 * regions" view (region === null) HIDES the geo-restricted region — its records
 * are only reachable by explicitly requesting that region from an allowed
 * country, so completeness can't be maxed without proxying in.
 */
export function getPublicPage(region: string | null, page: number): ListingPage {
  const filtered = region
    ? MEGACORP_LISTINGS.filter((l) => l.region === region)
    : MEGACORP_LISTINGS.filter((l) => l.region !== RESTRICTED_REGION);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * PAGE_SIZE;
  return {
    items: filtered.slice(start, start + PAGE_SIZE).map(toPublic),
    page: p,
    pageSize: PAGE_SIZE,
    total,
    totalPages,
    region: region ?? null,
  };
}
