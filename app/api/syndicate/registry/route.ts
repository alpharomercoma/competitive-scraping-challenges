import { NextRequest, NextResponse } from "next/server";
import { verifySessionCookie } from "@/lib/tokens";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { getRegistryPage } from "@/lib/server/answer-keys/syndicate";
import { originLatency } from "@/lib/server/latency";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Hidden registry API — clearance-gated. Excludes the inner circle. */
export async function GET(req: NextRequest) {
  if (!(await verifySessionCookie(req.cookies.get("syn_clearance")?.value, "syn-clearance"))) {
    return NextResponse.json(
      { error: "No clearance. Pass the behavioral gate at /syndicate to earn a syn_clearance cookie." },
      { status: 403 }
    );
  }
  const team = await resolveTeam(req, req.cookies.get("syn_team")?.value);
  if (!team) {
    return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });
  }

  const limit = await guard("syndicate", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  await recordFirstSeen("syndicate", team.teamId);
  await recordHit("syndicate", team.teamId);

  await originLatency("syndicate");
  const faction = req.nextUrl.searchParams.get("faction");
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;
  return NextResponse.json(getRegistryPage(faction, page));
}
