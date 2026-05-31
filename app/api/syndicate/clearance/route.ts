import { NextRequest, NextResponse } from "next/server";
import { assessMousePath, type MouseSample } from "@/lib/server/mousegate";
import { signSessionCookie, verifyTeamToken, bearerFrom } from "@/lib/tokens";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";

export const runtime = "nodejs";

/**
 * Behavioral clearance gate. The client posts recorded mousemove samples; we
 * accept humanized "mouse wander" and reject scripted paths. On success we issue
 * the signed `syn_clearance` cookie required by the registry. If a valid team
 * token is supplied we also set `syn_team` for browser-based scrapers.
 */
export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const limit = await guard("syndicate", [ip]);
  if (!limit.ok) return limitResponse(limit);

  let body: { samples?: MouseSample[]; token?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const verdict = assessMousePath(body.samples ?? []);
  if (!verdict.human) {
    return NextResponse.json(
      { ok: false, cleared: false, verdict, hint: "Movement looks scripted. Add humanized wander + variable timing." },
      { status: 403 }
    );
  }

  const token = body.token ?? bearerFrom(req) ?? undefined;
  const claims = token ? await verifyTeamToken(token) : null;

  const res = NextResponse.json({ ok: true, cleared: true, verdict, teamName: claims?.teamName ?? null });
  res.cookies.set("syn_clearance", await signSessionCookie("syn-clearance"), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 60,
  });
  if (claims && token) {
    res.cookies.set("syn_team", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60 });
  }
  return res;
}
