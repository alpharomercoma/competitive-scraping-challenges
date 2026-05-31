/** Shared domain for Site 7 — "Statehouse Business Registry"
 *  (Office of the Secretary of State · Business Services Division).
 *
 *  Modeled on real US SoS entity-search portals (Indiana INBiz, Mississippi
 *  SOS): an ASP.NET-style search form gated by a CAPTCHA, results paged via
 *  WebForms `__doPostBack` (no `?page=` — you must round-trip the `__VIEWSTATE`
 *  hidden field), and a detail page whose registered-agent EMAIL exists only as
 *  a scanned image (OCR-only). The whole site is US-geo-locked (real registries
 *  sit behind US-only WAFs), forcing a US proxy. */

export const ENTITY_TYPES = [
  "Domestic LLC",
  "Domestic For-Profit Corporation",
  "Domestic Nonprofit Corporation",
  "Foreign LLC",
  "Foreign For-Profit Corporation",
  "Domestic Limited Partnership",
] as const;

export const STATUSES = ["Active", "Admin Dissolved", "Withdrawn", "Merged", "Revoked"] as const;

export const SEARCH_TYPES = ["StartsWith", "Contains", "ExactMatch"] as const;
export const NAME_TYPES = ["Business Name", "Registered Agent", "Principal Name"] as const;

export type Entity = {
  businessId: string; // e.g. "SH-2007061500423" — the ID_KEY (also the [id] route param)
  name: string; // "ACME LOGISTICS LLC"
  type: string; // ENTITY_TYPES
  status: string; // STATUSES
  formationDate: string; // ISO date (yyyy-mm-dd), shown in the results table
  // Detail-page HTML (not in the results table):
  registeredAgent: string;
  principalAddress: string;
  // OCR-only — rendered into a noisy scanned PNG; NEVER in HTML or JSON:
  agentEmail: string;
};

/** Public results-table row — no agent, no address, no email. */
export type PublicEntity = {
  businessId: string;
  name: string;
  type: string;
  status: string;
  formationDate: string;
};

export function toPublicEntity(e: Entity): PublicEntity {
  return { businessId: e.businessId, name: e.name, type: e.type, status: e.status, formationDate: e.formationDate };
}

export const STATEHOUSE_PAGE_SIZE = 10;

export const STATEHOUSE_DIR = "/challenges/statehouse";
/** The scanned registered-agent email image — rendered on the fly (runtime SVG),
 *  so the registry scales to any size with no committed per-record assets. */
export function agentEmailImgPath(businessId: string): string {
  return `/api/statehouse/agent/${businessId}`;
}
/** A distorted math-captcha image by pool index. */
export function mathCaptchaPath(id: number | string): string {
  return `${STATEHOUSE_DIR}/captcha/${id}.png`;
}
