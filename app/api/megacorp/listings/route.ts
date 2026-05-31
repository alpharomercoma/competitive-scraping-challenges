import { NextRequest, NextResponse } from "next/server";
import { verifySessionCookie } from "@/lib/tokens";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { guard, limitResponse } from "@/lib/ratelimit";
import { recordHit } from "@/lib/server/stealth";
import { clientIp } from "@/lib/net";
import { getPublicPage } from "@/lib/server/answer-keys/megacorp";
import { checkRegionGeo, RESTRICTED_REGION } from "@/lib/geo";
import { originLatency } from "@/lib/server/latency";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * The "hidden" JSON API — the curl_cffi fast path. Returns redacted listing
 * data (no salary/email; those live only in the OCR images). Defenses:
 *  - requires the og_session cookie (session gate)
 *  - requires a team Bearer token (identity + speed/stealth tracking)
 *  - per-(token, IP) rate limit + fragile-origin circuit breaker
 */
export async function GET(req: NextRequest) {
  // Session gate.
  const cookie = req.cookies.get("og_session")?.value;
  if (!(await verifySessionCookie(cookie, "megacorp"))) {
    return NextResponse.json(
      {
        error:
          "No OmniCorp session. Visit the parent site (/megacorp) to obtain a session cookie first.",
      },
      { status: 403 }
    );
  }

  // Identity (bearer token or og_team cookie).
  const team = await resolveTeam(req, req.cookies.get("og_team")?.value);
  if (!team) {
    return NextResponse.json(
      { error: "Missing or invalid team token (Authorization: Bearer <token>)." },
      { status: 401 }
    );
  }

  // Load + circuit breaker (per token AND IP).
  const ip = clientIp(req);
  const limit = await guard("megacorp", [team.teamId, ip]);
  if (!limit.ok) return limitResponse(limit);

  // Telemetry for speed + stealth scoring.
  await recordFirstSeen("megacorp", team.teamId);
  await recordHit("megacorp", team.teamId);

  const region = req.nextUrl.searchParams.get("region");
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;

  // Geo gate: the restricted region requires an allowed country (proxy/VPN).
  if (region === RESTRICTED_REGION) {
    const geo = checkRegionGeo(req, region);
    if (!geo.allowed) {
      return NextResponse.json(
        {
          error: `Region '${region}' is restricted to ${geo.allowedCountries.join(", ")}. Your request appears to originate from ${geo.country ?? "an unknown location"}. Route through an allowed-country proxy/VPN to access these postings.`,
          restrictedRegion: region,
          allowedCountries: geo.allowedCountries,
          detectedCountry: geo.country,
        },
        { status: 451 } // Unavailable For Legal Reasons
      );
    }
  }

  await originLatency("megacorp");
  return NextResponse.json(getPublicPage(region, page));
}
