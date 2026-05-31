import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { checkRegionGeoFromHeaders } from "./geo";

// These tests assume the defaults: restricted region "na-east", allowed "US".
const RESTRICTED = "na-east";

function hdr(country?: string): Headers {
  const h = new Headers();
  if (country) h.set("x-vercel-ip-country", country);
  return h;
}

describe("checkRegionGeoFromHeaders", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    delete process.env.GEO_ALLOWED_COUNTRIES;
    delete process.env.MEGACORP_RESTRICTED_REGION;
    delete process.env.GEO_SIMULATE_COUNTRY;
    delete process.env.ALLOW_GEO_DEBUG;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("allows any country for an unrestricted region", () => {
    expect(checkRegionGeoFromHeaders(hdr("PH"), "apac").allowed).toBe(true);
  });

  it("allows the restricted region from an allowed country", () => {
    expect(checkRegionGeoFromHeaders(hdr("US"), RESTRICTED).allowed).toBe(true);
  });

  it("blocks the restricted region from a disallowed country", () => {
    const v = checkRegionGeoFromHeaders(hdr("PH"), RESTRICTED);
    expect(v.allowed).toBe(false);
    expect(v.country).toBe("PH");
    expect(v.allowedCountries).toEqual(["US"]);
  });

  it("allows the restricted region when country is unknown (local/dev)", () => {
    expect(checkRegionGeoFromHeaders(hdr(), RESTRICTED).allowed).toBe(true);
  });

  it("honors a custom allow-list from env", () => {
    process.env.GEO_ALLOWED_COUNTRIES = "DE, FR";
    expect(checkRegionGeoFromHeaders(hdr("FR"), RESTRICTED).allowed).toBe(true);
    expect(checkRegionGeoFromHeaders(hdr("US"), RESTRICTED).allowed).toBe(false);
  });
});
