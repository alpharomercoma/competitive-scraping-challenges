import { NextRequest, NextResponse } from "next/server";
import { signSessionCookie } from "@/lib/tokens";
import { PARTNER_HOTELS } from "@/lib/casino";

export const runtime = "nodejs";

/** Visit a partner hotel to prefetch its comp cookie (trust-building). */
export async function POST(req: NextRequest, ctx: { params: Promise<{ hotel: string }> }) {
  const { hotel } = await ctx.params;
  if (!(PARTNER_HOTELS as readonly string[]).includes(hotel)) {
    return NextResponse.json({ error: "Unknown partner property." }, { status: 404 });
  }
  const res = NextResponse.json({ ok: true, hotel, message: `Comp profile cached for ${hotel}.` });
  res.cookies.set(`comp_${hotel}`, await signSessionCookie(`casino-comp-${hotel}`), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60,
  });
  return res;
}
