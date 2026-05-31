import { NextRequest, NextResponse } from "next/server";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { checkSiteGeoFromHeaders } from "@/lib/geo";
import { checkCasinoAccess } from "@/lib/server/casino-access";
import { getBetPage } from "@/lib/server/answer-keys/casino";
import { originLatency } from "@/lib/server/latency";

export const runtime = "nodejs";
export const maxDuration = 30;

/** The VIP betting ledger — behind the full Pit Boss trust chain. */
export async function GET(req: NextRequest) {
  const geo = checkSiteGeoFromHeaders("casino", req.headers);
  if (!geo.allowed) {
    return NextResponse.json(
      { error: `The floor is open only to the ${geo.rule?.label}. Your origin (${geo.country}) is blocked — appear to be a US tourist (proxy + en-US + America/Los_Angeles).`, allowedCountries: geo.rule?.countries },
      { status: 451 }
    );
  }

  const access = await checkCasinoAccess(req);
  if (!access.ok) {
    return NextResponse.json(
      { error: "Pit boss turned you away.", missing: access.missing, hint: "Prefetch comp cookies from all partner hotels, spoof en-US + America/Los_Angeles, and pass the floor-surveillance behavioral gate first." },
      { status: 403 }
    );
  }

  const team = await resolveTeam(req, req.cookies.get("gn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });

  const limit = await guard("casino", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  await recordFirstSeen("casino", team.teamId);
  await recordHit("casino", team.teamId);

  await originLatency("casino"); // live action
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;
  return NextResponse.json(getBetPage(page));
}
