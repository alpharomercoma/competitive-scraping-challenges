import { NextRequest, NextResponse } from "next/server";
import { signSessionCookie } from "@/lib/tokens";
import { resolveTeam } from "@/lib/server/teams";
import { audioVariantForTeam, matchTranscript } from "@/lib/server/answer-keys/syndicate";
import { audioPath } from "@/lib/syndicate";

export const runtime = "nodejs";

/** GET — reveal this team's assigned intercept audio. */
export async function GET(req: NextRequest) {
  const team = await resolveTeam(req, req.cookies.get("syn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });
  const variant = audioVariantForTeam(team.teamId);
  return NextResponse.json({
    variant,
    audioUrl: audioPath(variant),
    instructions:
      "Transcribe the intercepted comms (NATO phonetic words) and POST { transcript } to unlock the inner circle.",
  });
}

/** POST { transcript } — verify the transcription, unlock inner-circle access. */
export async function POST(req: NextRequest) {
  const team = await resolveTeam(req, req.cookies.get("syn_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing team token." }, { status: 401 });

  let body: { transcript?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const transcript = typeof body.transcript === "string" ? body.transcript : "";

  const variant = audioVariantForTeam(team.teamId);
  // Per-word NATO match with tolerance — robust to imperfect STT.
  const m = matchTranscript(variant, transcript);
  if (!m.ok) {
    return NextResponse.json(
      { ok: false, unlocked: false, hits: m.hits, needed: m.needed, hint: "Not enough words recognized. Use a stronger STT model (Whisper base/small+)." },
      { status: 403 }
    );
  }

  const res = NextResponse.json({ ok: true, unlocked: true, hits: m.hits, needed: m.needed });
  res.cookies.set("syn_audio", await signSessionCookie("syn-audio"), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 60,
  });
  return res;
}
