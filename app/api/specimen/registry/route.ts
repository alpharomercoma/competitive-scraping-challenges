import { NextRequest, NextResponse } from "next/server";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { assessFingerprint } from "@/lib/server/fingerprint";
import { rotationGate, rotationEnabled } from "@/lib/server/rotation";
import { getSpecimenPage } from "@/lib/server/answer-keys/specimen";
import { originLatency } from "@/lib/server/latency";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Public specimen index — fingerprint-gated. Summary fields only. */
export async function GET(req: NextRequest) {
  const fp = assessFingerprint(req.headers);
  if (!fp.trusted) {
    return NextResponse.json(
      {
        error: "Access verification failed. Automated client detected.",
        signals: fp.signals,
        hint: "Present a realistic browser fingerprint (real User-Agent + Accept-Language). curl_cffi impersonation or a stealthed browser passes.",
      },
      { status: 403 }
    );
  }

  const team = await resolveTeam(req, req.cookies.get("spec_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });

  const ip = clientIp(req);
  const limit = await guard("specimen", [team.teamId, ip]);
  if (!limit.ok) return limitResponse(limit);
  if (rotationEnabled()) {
    const rot = await rotationGate("specimen", team.teamId, ip);
    if (!rot.ok) return limitResponse(rot);
  }

  await recordFirstSeen("specimen", team.teamId);
  await recordHit("specimen", team.teamId);

  await originLatency("specimen");
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;
  return NextResponse.json(getSpecimenPage(page));
}
