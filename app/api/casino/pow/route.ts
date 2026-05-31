import { NextRequest, NextResponse } from "next/server";
import { createPowChallenge, verifyPow, type PublicChallenge } from "@/lib/server/altcha";
import { signSessionCookie } from "@/lib/tokens";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import type { Solution } from "altcha-lib";

export const runtime = "nodejs";

/**
 * "Cage clearance" proof-of-work. Before the VIP ledger the cage makes every
 * client burn CPU on an ALTCHA hashcash challenge — a stand-in for the PoW walls
 * real sites use to price-out high-rate scraping.
 *   GET  -> mint a signed challenge {parameters, signature}
 *   POST -> {challenge, solution} ; on success set the signed `pow_ok` cookie
 */
export async function GET(req: NextRequest) {
  const limit = await guard("casino", [clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);
  const challenge = await createPowChallenge(Math.floor(Date.now() / 1000));
  return NextResponse.json(challenge, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const limit = await guard("casino", [clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  let body: { challenge?: PublicChallenge; solution?: Solution };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!body.challenge || !body.solution) {
    return NextResponse.json({ error: "Expected { challenge, solution }." }, { status: 400 });
  }

  const verdict = await verifyPow(body.challenge, body.solution, Math.floor(Date.now() / 1000));
  if (!verdict.ok) {
    return NextResponse.json(
      { ok: false, error: `Cage rejected the proof: ${verdict.reason}.`, hint: "Fetch a fresh challenge from GET /api/casino/pow and brute-force the counter." },
      { status: 403 }
    );
  }
  const res = NextResponse.json({ ok: true, cleared: true });
  res.cookies.set("pow_ok", await signSessionCookie("casino-pow", 20 * 60), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 20 * 60,
  });
  return res;
}
