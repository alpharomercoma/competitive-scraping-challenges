import { describe, it, expect } from "vitest";
import {
  viewStateFields,
  decodeAndVerify,
  nextCursor,
  prevCursor,
  encodeViewState,
  signEventValidation,
  totalPages,
  type SearchCursor,
} from "./viewstate";

const base: SearchCursor = {
  q: "ACME",
  searchType: "StartsWith",
  nameType: "Business Name",
  page: 1,
  total: 47,
  iat: 1_700_000_000,
};

describe("viewstate (__VIEWSTATE / __EVENTVALIDATION postback)", () => {
  it("round-trips a cursor through the signed hidden fields", () => {
    const { viewState, eventValidation } = viewStateFields(base);
    const cursor = decodeAndVerify(viewState, eventValidation);
    expect(cursor).toEqual(base);
  });

  it("rejects a tampered __VIEWSTATE with a stale __EVENTVALIDATION", () => {
    const { eventValidation } = viewStateFields(base);
    // Attacker hand-edits the page (and total) but can't recompute the HMAC tag.
    const forged = encodeViewState({ ...base, page: 99 });
    expect(decodeAndVerify(forged, eventValidation)).toBeNull();
  });

  it("rejects a missing or malformed field", () => {
    expect(decodeAndVerify(undefined, "x")).toBeNull();
    expect(decodeAndVerify("not-base64!", signEventValidation("not-base64!"))).toBeNull();
  });

  it("nextCursor advances and clamps at the last page", () => {
    expect(totalPages(47, 10)).toBe(5);
    let c = base;
    for (let i = 0; i < 10; i++) c = nextCursor(c, 10);
    expect(c.page).toBe(5); // clamped
    expect(prevCursor({ ...base, page: 1 }).page).toBe(1); // clamped at 1
  });
});
