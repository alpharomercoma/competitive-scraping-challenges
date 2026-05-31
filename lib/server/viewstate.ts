import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { secretString } from "../tokens";

/**
 * ASP.NET WebForms `__VIEWSTATE` / `__EVENTVALIDATION` emulation for the
 * Statehouse registry's stateful pagination.
 *
 * Real SoS portals page their results with `__doPostBack` — there is no
 * `?page=N`. The current search state lives in an opaque, bloated `__VIEWSTATE`
 * hidden field that the client must echo back on every postback. We mirror that
 * exactly: `__VIEWSTATE` is a base64 blob of the search cursor (deliberately
 * *decodable* — the realism is the round-trip, not secrecy), and
 * `__EVENTVALIDATION` is an HMAC tag over it so a hand-edited page/query is
 * rejected. To paginate, a scraper must scrape both hidden fields out of the
 * HTML and re-POST them with `__EVENTTARGET=gvResults` / `__EVENTARGUMENT=Page$Next`.
 *
 * Stateless: the cursor is fully carried in the fields + signed, so the server
 * stores nothing (works on the in-memory Redis fallback / Vercel Hobby).
 */

export type SearchCursor = {
  q: string; // raw query text (txtBusinessName)
  searchType: string; // StartsWith | Contains | ExactMatch
  nameType: string; // Business Name | Registered Agent | Principal Name
  page: number; // 1-based
  total: number; // total matching rows (so we can clamp/last-page)
  iat: number; // issued-at (epoch seconds) — bounds replay
};

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

/** The `__VIEWSTATE` blob: base64url(JSON(cursor)). Decodable by design. */
export function encodeViewState(cursor: SearchCursor): string {
  return b64url(Buffer.from(JSON.stringify(cursor), "utf8"));
}

/** The `__EVENTVALIDATION` tag: truncated HMAC over the viewstate blob. */
export function signEventValidation(viewState: string): string {
  return createHmac("sha256", secretString()).update(viewState).digest("hex").slice(0, 32);
}

/** Render both hidden fields for a cursor. */
export function viewStateFields(cursor: SearchCursor): { viewState: string; eventValidation: string } {
  const viewState = encodeViewState(cursor);
  return { viewState, eventValidation: signEventValidation(viewState) };
}

/** Verify the tag and decode the cursor, or null if tampered / malformed. */
export function decodeAndVerify(viewState: string | undefined, eventValidation: string | undefined): SearchCursor | null {
  if (!viewState || !eventValidation) return null;
  const expected = signEventValidation(viewState);
  // constant-time compare of equal-length hex tags
  if (eventValidation.length !== expected.length) return null;
  try {
    if (!timingSafeEqual(Buffer.from(eventValidation), Buffer.from(expected))) return null;
  } catch {
    return null;
  }
  try {
    const cursor = JSON.parse(unb64url(viewState).toString("utf8")) as SearchCursor;
    if (typeof cursor.page !== "number" || typeof cursor.total !== "number") return null;
    return cursor;
  } catch {
    return null;
  }
}

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Advance the cursor one page (clamped to the last page). */
export function nextCursor(cursor: SearchCursor, pageSize: number): SearchCursor {
  return { ...cursor, page: Math.min(cursor.page + 1, totalPages(cursor.total, pageSize)) };
}

/** Step the cursor back one page (clamped to page 1). */
export function prevCursor(cursor: SearchCursor): SearchCursor {
  return { ...cursor, page: Math.max(cursor.page - 1, 1) };
}
