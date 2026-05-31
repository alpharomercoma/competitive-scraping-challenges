import { NextRequest, NextResponse } from "next/server";
import { signSessionCookie } from "@/lib/tokens";
import { resolveTeam } from "@/lib/server/teams";
import { audioVariantForTeam, matchTranscript } from "@/lib/server/answer-keys/syndicate";
import { audioPath } from "@/lib/syndicate";

export const runtime = "nodejs";

/** Auction verification CAPTCHA — reuses the intercept-audio system. Solve with STT. */
export async function GET(req: NextRequest) {
  const team = await resolveTeam(req, req.cookies.get("gn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });
  const variant = audioVariantForTeam(team.teamId);
  return NextResponse.json({ variant, audioUrl: audioPath(variant), instructions: "Transcribe the audio (Whisper/STT) and POST { transcript } to clear the auction CAPTCHA." });
}

export async function POST(req: NextRequest) {
  const team = await resolveTeam(req, req.cookies.get("gn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });
  let body: { transcript?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const m = matchTranscript(audioVariantForTeam(team.teamId), String(body.transcript ?? ""));
  if (!m.ok) return NextResponse.json({ ok: false, cleared: false, hits: m.hits, needed: m.needed, hint: "Use a stronger STT model." }, { status: 403 });
  const res = NextResponse.json({ ok: true, cleared: true });
  res.cookies.set("asic_captcha", await signSessionCookie("asic-captcha"), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60 });
  return res;
}
