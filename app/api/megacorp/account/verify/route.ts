import { NextRequest, NextResponse } from "next/server";
import { verifyAccount } from "@/lib/server/megacorp-account";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: { email?: unknown; code?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const r = await verifyAccount(String(body.email ?? ""), String(body.code ?? ""));
  if (!r.ok) return NextResponse.json(r, { status: 400 });
  return NextResponse.json({ ok: true, next: "Account active. POST /api/megacorp/account/login { email, password } to sign in." });
}
