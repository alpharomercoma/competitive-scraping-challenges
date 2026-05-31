import { NextRequest, NextResponse } from "next/server";
import { resolveTeam } from "@/lib/server/teams";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { checkSiteGeoFromHeaders } from "@/lib/geo";
import { originLatency } from "@/lib/server/latency";
import { getWreck } from "@/lib/server/answer-keys/salvage";

export const runtime = "nodejs";

/**
 * Hover-to-load nested manifest. The registry page calls this only when a row
 * is hovered; a static-HTML scrape misses it. Scrapers must discover and call
 * the endpoint (or emulate hover via Playwright).
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const geo = checkSiteGeoFromHeaders("salvage", req.headers);
  if (!geo.allowed) {
    return NextResponse.json({ error: `Restricted to ${geo.rule?.label}.` }, { status: 451 });
  }
  // Loaded only via the page's hover XHR — requires the X-Requested-With header.
  if ((req.headers.get("x-requested-with") ?? "").toLowerCase() !== "xmlhttprequest") {
    return NextResponse.json(
      { error: "Manifest loads via XHR on hover. Send 'X-Requested-With: XMLHttpRequest' (or emulate the hover in a browser)." },
      { status: 403 }
    );
  }
  const team = await resolveTeam(req, req.cookies.get("gn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });

  const limit = await guard("salvage", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  await originLatency("salvage");
  const { uuid } = await ctx.params;
  const w = getWreck(uuid);
  if (!w) return NextResponse.json({ error: "No such wreck." }, { status: 404 });
  return NextResponse.json({ uuid: w.uuid, manifest: w.manifest });
}
