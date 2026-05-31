import { NextRequest, NextResponse } from "next/server";
import { assessBehavior } from "@/lib/server/behavior";
import { signSessionCookie } from "@/lib/tokens";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";

export const runtime = "nodejs";

/**
 * "Floor surveillance" behavioral gate. Post your floor activity — humanized
 * mouse wander + scrolling the buffet menu + idle reading — before the ledger
 * unlocks. Scripts that jump straight to the data get blacklisted.
 */
export async function POST(req: NextRequest) {
  const limit = await guard("casino", [clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  let body: { mouse?: []; scrolls?: number; dwellMs?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const verdict = assessBehavior(
    { mouse: body.mouse, scrolls: body.scrolls, dwellMs: body.dwellMs },
    { needMouse: true, minScrolls: 4, minDwellMs: 4000 }
  );
  if (!verdict.ok) {
    return NextResponse.json(
      { ok: false, passed: false, verdict, hint: "Wander the floor: humanized mouse, scroll the menu, and idle-read for a few seconds before approaching the cage." },
      { status: 403 }
    );
  }
  const res = NextResponse.json({ ok: true, passed: true, verdict });
  res.cookies.set("floor_ok", await signSessionCookie("casino-floor"), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 20 * 60,
  });
  return res;
}
