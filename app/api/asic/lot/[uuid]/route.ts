import { NextRequest, NextResponse } from "next/server";
import { resolveTeam } from "@/lib/server/teams";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { checkSiteGeoFromHeaders } from "@/lib/geo";
import { verifySessionCookie } from "@/lib/tokens";
import { assessFingerprint } from "@/lib/server/fingerprint";
import { rotationGate, rotationEnabled } from "@/lib/server/rotation";
import { getLot, expectedGateAnswer, documentsFor } from "@/lib/server/answer-keys/asic";
import { challengePath } from "@/lib/asic";
import { originLatency } from "@/lib/server/latency";
import { xorB64 } from "@/lib/server/obfuscate";

export const runtime = "nodejs";

/**
 * Lot detail — the "Detail popup" payload. Business-registry pattern: a few
 * columns are public; the deep settlement + the list of named PDF documents
 * live here, behind:
 *   - geo block + audio CAPTCHA (entry) + fingerprint (curl_cffi) + don't-hammer
 *   - a PER-RECORD arithmetic challenge: pass ?a=<answer> for THIS lot's
 *     "x + y = ?" image (each lot differs). OCR the challenge image, add, submit.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const geo = checkSiteGeoFromHeaders("asic", req.headers);
  if (!geo.allowed) return NextResponse.json({ error: `Blocked jurisdiction (${geo.country}).` }, { status: 451 });

  if (!(await verifySessionCookie(req.cookies.get("asic_captcha")?.value, "asic-captcha"))) {
    return NextResponse.json({ error: "Auction CAPTCHA not cleared. Solve /api/asic/captcha first." }, { status: 403 });
  }

  const fp = assessFingerprint(req.headers);
  if (!fp.trusted) {
    return NextResponse.json({ error: "Sealed channel rejects automated clients.", signals: fp.signals, hint: "Impersonate a real browser (curl_cffi)." }, { status: 403 });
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

  const { uuid } = await ctx.params;
  const lot = getLot(uuid);
  if (!lot) return NextResponse.json({ error: "No such lot." }, { status: 404 });

  // Per-record arithmetic gate: solve THIS lot's "x + y = ?" image.
  const expected = expectedGateAnswer(uuid);
  const a = Number(req.nextUrl.searchParams.get("a"));
  if (!Number.isFinite(a) || a !== expected) {
    return NextResponse.json(
      { error: "Detail locked. Solve this record's arithmetic challenge (OCR the challenge image) and pass ?a=<answer>.", challenge: challengePath(uuid) },
      { status: 403 }
    );
  }

  await originLatency("asic"); // popup loads after a delay
  // Sealed payload — never plain JSON in the Network tab. base64( xor(json, lotId) ).
  return NextResponse.json({
    uuid: lot.uuid,
    hardware: lot.hardware,
    alg: "xor-b64",
    hint: "payload = base64( bytewise-xor( utf8(json), utf8(lot uuid) ) )",
    enc: xorB64({ settlement: lot.settlement, documents: documentsFor(uuid) }, uuid),
  });
}
