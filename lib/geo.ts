/**
 * Geo-gating: some target regions are restricted to certain countries, forcing
 * participants to route through a proxy / VPN (even a free one) — exactly the
 * "manage digital identities" lesson.
 *
 * On Vercel the client country is provided server-side via `x-vercel-ip-country`
 * and cannot be spoofed by the client. Locally there is no such header, so for
 * testing we honor `GEO_SIMULATE_COUNTRY`, and an `x-debug-country` request
 * header ONLY when `ALLOW_GEO_DEBUG=1` (never set in production).
 */

// Which Site-1 region is geo-restricted, and to which countries.
// Organizers should set GEO_ALLOWED_COUNTRIES to a country their participants
// are NOT in, so everyone must proxy in.
export const RESTRICTED_REGION =
  process.env.MEGACORP_RESTRICTED_REGION ?? "na-east";

export function allowedCountries(): string[] {
  return (process.env.GEO_ALLOWED_COUNTRIES ?? "US")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
}

/** Best-effort client country (ISO-2, upper-case) or null if unknown. */
export function clientCountryFromHeaders(h: Headers): string | null {
  if (process.env.ALLOW_GEO_DEBUG === "1") {
    const dbg = h.get("x-debug-country");
    if (dbg) return dbg.toUpperCase();
  }
  const vercel = h.get("x-vercel-ip-country");
  if (vercel) return vercel.toUpperCase();
  if (process.env.GEO_SIMULATE_COUNTRY) {
    return process.env.GEO_SIMULATE_COUNTRY.toUpperCase();
  }
  return null;
}

export function clientCountry(req: Request): string | null {
  return clientCountryFromHeaders(req.headers);
}

export function isRegionRestricted(regionId: string): boolean {
  return regionId === RESTRICTED_REGION;
}

export type GeoVerdict = {
  allowed: boolean;
  country: string | null;
  allowedCountries: string[];
};

/**
 * Decide whether a request may access a given region. Unrestricted regions are
 * always allowed. For the restricted region, an unknown country (e.g. local dev
 * with no geo header configured) is treated as ALLOWED so the app is usable
 * out-of-the-box; once a country is known it must be in the allow-list.
 */
export function checkRegionGeoFromHeaders(h: Headers, regionId: string): GeoVerdict {
  const allowList = allowedCountries();
  const country = clientCountryFromHeaders(h);
  if (!isRegionRestricted(regionId)) {
    return { allowed: true, country, allowedCountries: allowList };
  }
  const allowed = country === null ? true : allowList.includes(country);
  return { allowed, country, allowedCountries: allowList };
}

export function checkRegionGeo(req: Request, regionId: string): GeoVerdict {
  return checkRegionGeoFromHeaders(req.headers, regionId);
}

// ---------------------------------------------------------------------------
// Per-site (whole-target) geolocking — thematic, with env overrides.
// "allow" = only these countries may access; "block" = these are forbidden.
// Unknown country (local dev / no geo header) is always allowed so the app is
// usable out of the box.
// ---------------------------------------------------------------------------

export type SiteGeo = { mode: "allow" | "block"; countries: string[]; label: string };

const SITE_GEO: Record<string, SiteGeo> = {
  // Las Vegas gaming licence — real-world geo-restriction (US only).
  casino: { mode: "allow", countries: ["US"], label: "licensed US gaming jurisdiction" },
  // Dark-web marketplace blocks enforcement-cooperating jurisdictions.
  blackmarket: { mode: "block", countries: ["US", "GB", "DE", "FR", "CA", "AU"], label: "enforcement-cooperating jurisdictions" },
  // US Secretary-of-State registry — real portals sit behind US-only WAFs.
  statehouse: { mode: "allow", countries: ["US"], label: "US Secretary-of-State jurisdiction" },
};

function siteGeoFor(scope: string): SiteGeo | null {
  const envMode = process.env[`GEO_${scope.toUpperCase()}_MODE`];
  const envCountries = process.env[`GEO_${scope.toUpperCase()}_COUNTRIES`];
  const base = SITE_GEO[scope];
  if (!base && !envMode) return null;
  return {
    mode: (envMode as "allow" | "block") ?? base?.mode ?? "allow",
    countries: envCountries
      ? envCountries.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean)
      : base?.countries ?? [],
    label: base?.label ?? "restricted jurisdictions",
  };
}

export type SiteGeoVerdict = { allowed: boolean; country: string | null; rule: SiteGeo | null };

export function checkSiteGeoFromHeaders(scope: string, h: Headers): SiteGeoVerdict {
  const rule = siteGeoFor(scope);
  const country = clientCountryFromHeaders(h);
  if (!rule || country === null) return { allowed: true, country, rule };
  const inSet = rule.countries.includes(country);
  const allowed = rule.mode === "allow" ? inSet : !inSet;
  return { allowed, country, rule };
}
