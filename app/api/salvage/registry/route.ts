import { NextRequest, NextResponse } from "next/server";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { checkSiteGeoFromHeaders } from "@/lib/geo";
import { getWreckPage } from "@/lib/server/answer-keys/salvage";

export const runtime = "nodejs";
export const maxDuration = 60;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Salvage registry — a SIMULATED STREAMED endpoint (NDJSON). The "low-bandwidth
 * oceanic archive" dribbles records out one line at a time with a per-record
 * delay, the way a clunky legacy server would. A scraper must read the whole
 * stream to completion (and wait) — `requests.get(..., stream=True)` /
 * `for line in resp.iter_lines()`. First line is a meta object, then one wreck
 * per line. Some records are sparse/incomplete (missing coords or cargo).
 */
export async function GET(req: NextRequest) {
  const geo = checkSiteGeoFromHeaders("salvage", req.headers);
  if (!geo.allowed) {
    return NextResponse.json(
      { error: `Archive restricted to ${geo.rule?.label}. Route through an allowed jurisdiction.`, allowedCountries: geo.rule?.countries },
      { status: 451 }
    );
  }
  const team = await resolveTeam(req, req.cookies.get("gn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });

  const limit = await guard("salvage", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  await recordFirstSeen("salvage", team.teamId);
  await recordHit("salvage", team.teamId);

  const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;
  const { items, total, totalPages } = getWreckPage(page);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode(JSON.stringify({ stream: "ndjson", page, totalPages, total }) + "\n"));
      for (const w of items) {
        await sleep(120 + Math.random() * 360); // simulated drip per record
        controller.enqueue(encoder.encode(JSON.stringify(w) + "\n"));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
