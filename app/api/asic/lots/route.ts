import { NextRequest, NextResponse } from "next/server";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { checkSiteGeoFromHeaders } from "@/lib/geo";
import { verifySessionCookie } from "@/lib/tokens";
import { getLotPage } from "@/lib/server/answer-keys/asic";
import { originLatency } from "@/lib/server/latency";
import { rotationGate, rotationEnabled } from "@/lib/server/rotation";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Obfuscated auction listing (table view — masked bids, few columns). */
export async function GET(req: NextRequest) {
  const geo = checkSiteGeoFromHeaders("asic", req.headers);
  if (!geo.allowed) {
    return NextResponse.json({ error: `Marketplace blocks ${geo.rule?.label}. Your origin (${geo.country}) is logged. Route through a non-cooperating jurisdiction.`, blockedExample: geo.rule?.countries }, { status: 451 });
  }
  if (!(await verifySessionCookie(req.cookies.get("asic_captcha")?.value, "asic-captcha"))) {
    return NextResponse.json({ error: "Auction CAPTCHA not cleared. Solve /api/asic/captcha first." }, { status: 403 });
  }
  const team = await resolveTeam(req, req.cookies.get("gn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });
  const ip = clientIp(req);
  const limit = await guard("asic", [team.teamId, ip]);
  if (!limit.ok) return limitResponse(limit);
  if (rotationEnabled()) {
    const rot = await rotationGate("asic", team.teamId, ip);
    if (!rot.ok) return limitResponse(rot);
  }

  await recordFirstSeen("asic", team.teamId);
  await recordHit("asic", team.teamId);

  await originLatency("asic");
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;
  return NextResponse.json(getLotPage(page));
}
