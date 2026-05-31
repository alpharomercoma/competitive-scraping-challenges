import { NextRequest, NextResponse } from "next/server";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { assessFingerprint } from "@/lib/server/fingerprint";
import { rotationGate, rotationEnabled } from "@/lib/server/rotation";
import { getSpecimen } from "@/lib/server/answer-keys/specimen";
import { b64Json } from "@/lib/server/obfuscate";
import { verifySessionCookie } from "@/lib/tokens";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * The deeply-nested hidden dossier API — the ONLY source of full containment
 * data (never rendered in the HTML UI). Fingerprint-gated, so you must present
 * a real browser fingerprint (curl_cffi impersonation). It is ALSO sealed behind
 * the multi-round "biometric vision scan" (CLIP/SigLIP image grid): clear it at
 * /api/specimen/vision to earn the `spec_vision_ok` cookie before the vault opens.
 * The API can no longer be reached without solving the vision challenge.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const fp = assessFingerprint(req.headers);
  if (!fp.trusted) {
    return NextResponse.json(
      { error: "Containment vault sealed — automated client detected.", signals: fp.signals },
      { status: 403 }
    );
  }

  // Biometric vision scan must be cleared (multi-round CLIP/SigLIP image grid).
  if (!(await verifySessionCookie(req.cookies.get("spec_vision_ok")?.value, "specimen-vision"))) {
    return NextResponse.json(
      { error: "Vision scan required — clear the image-grid challenge at /api/specimen/vision (POST selections) to unseal the vault." },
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

  const { uuid } = await ctx.params;
  const s = getSpecimen(uuid);
  if (!s) return NextResponse.json({ error: "No such specimen." }, { status: 404 });

  // Deeply-nested payload (OCR-only chart metrics excluded), returned base64-
  // encoded — the Network tab shows an opaque blob; decode it to get the JSON.
  return NextResponse.json({
    uuid: s.uuid,
    designation: s.designation,
    encoding: "base64",
    data: b64Json({ dossier: s.dossier }),
  });
}
