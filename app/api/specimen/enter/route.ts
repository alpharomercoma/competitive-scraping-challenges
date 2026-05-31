import { NextRequest, NextResponse } from "next/server";
import { verifyTeamToken, bearerFrom } from "@/lib/tokens";

export const runtime = "nodejs";

/** Sets the spec_team cookie from a team token (for browser-based scrapers). */
export async function POST(req: NextRequest) {
  let token = bearerFrom(req);
  if (!token) {
    try {
      const body = (await req.json()) as { token?: unknown };
      if (typeof body?.token === "string") token = body.token;
    } catch {
      /* ignore */
    }
  }
  const claims = token ? await verifyTeamToken(token) : null;
  if (!claims || !token) {
    return NextResponse.json({ ok: false, error: "Invalid team token." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, teamName: claims.teamName });
  res.cookies.set("spec_team", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60 });
  return res;
}
