import { NextRequest, NextResponse } from "next/server";
import { verifySessionCookie } from "@/lib/tokens";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { getInnerCircle } from "@/lib/server/answer-keys/syndicate";

export const runtime = "nodejs";

/** Inner circle — requires clearance + team + a solved audio intercept. */
export async function GET(req: NextRequest) {
  if (!(await verifySessionCookie(req.cookies.get("syn_clearance")?.value, "syn-clearance"))) {
    return NextResponse.json({ error: "No clearance." }, { status: 403 });
  }
  if (!(await verifySessionCookie(req.cookies.get("syn_audio")?.value, "syn-audio"))) {
    return NextResponse.json(
      { error: "Inner circle is voice-locked. Solve your intercept audio (POST /api/syndicate/audio) first." },
      { status: 403 }
    );
  }
  const team = await resolveTeam(req, req.cookies.get("syn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });

  const limit = await guard("syndicate", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  await recordFirstSeen("syndicate", team.teamId);
  await recordHit("syndicate", team.teamId);

  return NextResponse.json({ members: getInnerCircle() });
}
