import { NextRequest, NextResponse } from "next/server";
import { resolveTeam } from "@/lib/server/teams";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { signSessionCookie } from "@/lib/tokens";
import { buildRound, verifyRoundToken, checkExactSet } from "@/lib/server/vision-round";
import { VISION_TILES, visionRounds } from "@/lib/server/answer-keys/vision";

export const runtime = "nodejs";

/**
 * The "biometric vision scan" gating the Specimen dossier vault — a multi-round
 * reCAPTCHA-style image grid solvable only by a vision model (CLIP/SigLIP).
 *   GET  -> mint round 1 { round, token }
 *   POST -> { roundToken, selected[] } ; correct -> next round, or final
 *           `spec_vision_ok` cookie after the terminal (no-match) round.
 */
export async function GET(req: NextRequest) {
  const team = await resolveTeam(req, req.cookies.get("spec_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });
  const limit = await guard("specimen", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);
  if (VISION_TILES.length < 9) {
    return NextResponse.json({ error: "Vision corpus unavailable — run `npm run gen:vision`." }, { status: 503 });
  }

  const now = Math.floor(Date.now() / 1000);
  const { round, token } = buildRound(team.teamId, 1, visionRounds(), VISION_TILES, now);
  return NextResponse.json({ round, token, instructions: `Select every tile containing: ${round.target}` }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const team = await resolveTeam(req, req.cookies.get("spec_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });
  const limit = await guard("specimen", [team.teamId, clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  let body: { roundToken?: string; selected?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const now = Math.floor(Date.now() / 1000);
  const claims = verifyRoundToken(body.roundToken, now);
  if (!claims || claims.teamId !== team.teamId) {
    return NextResponse.json({ ok: false, error: "Invalid or expired round token. Fetch a fresh scan." }, { status: 403 });
  }
  if (!checkExactSet(body.selected, claims.correct)) {
    return NextResponse.json({ ok: false, error: "Scan failed — selection does not match. Re-run the classifier." }, { status: 403 });
  }

  // Correct. Advance to the next round, or finalize after the terminal round.
  if (claims.r < claims.L) {
    const next = buildRound(team.teamId, claims.r + 1, claims.L, VISION_TILES, now);
    return NextResponse.json(
      { ok: true, round: next.round, token: next.token, instructions: `Select every tile containing: ${next.round.target}` },
      { headers: { "cache-control": "no-store" } }
    );
  }
  const res = NextResponse.json({ ok: true, cleared: true });
  res.cookies.set("spec_vision_ok", await signSessionCookie("specimen-vision", 20 * 60), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 20 * 60,
  });
  return res;
}
