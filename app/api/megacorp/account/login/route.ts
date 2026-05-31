import { NextRequest, NextResponse } from "next/server";
import { loginAccount } from "@/lib/server/megacorp-account";
import { signSessionCookie, verifyTeamToken, bearerFrom } from "@/lib/tokens";

export const runtime = "nodejs";

/**
 * Sign in to OmniCorp -> authenticated `og_session` cookie required by the
 * careers portal. If a greynet team token is supplied (body or bearer) we also
 * set `og_team` so scoring is attributed.
 */
export async function POST(req: NextRequest) {
  let body: { email?: unknown; password?: unknown; token?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const r = await loginAccount(String(body.email ?? ""), String(body.password ?? ""));
  if (!r.ok) return NextResponse.json(r, { status: 401 });

  const token = (typeof body.token === "string" ? body.token : null) ?? bearerFrom(req);
  const claims = token ? await verifyTeamToken(token) : null;

  const res = NextResponse.json({ ok: true, identified: Boolean(claims), teamName: claims?.teamName ?? null, message: "Signed in. Careers portal unlocked." });
  res.cookies.set("og_session", await signSessionCookie("megacorp"), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60 });
  if (claims && token) res.cookies.set("og_team", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60 });
  return res;
}
