import { NextRequest, NextResponse } from "next/server";
import { makeMathCaptcha, verifyMathCaptcha } from "@/lib/server/registry-captcha";
import { signSessionCookie } from "@/lib/tokens";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";

export const runtime = "nodejs";

/**
 * Statehouse search CAPTCHA. The Business Services search form is gated by a
 * distorted arithmetic image — OCR the operands + operator and compute the
 * result. (`STATEHOUSE_CAPTCHA_DISABLED=1` short-circuits it for harnesses.)
 *   GET  -> { captchaId, url }
 *   POST -> { captchaId, answer } ; on success set the signed `reg_math_ok` cookie
 */
export async function GET(req: NextRequest) {
  const limit = await guard("statehouse", [clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);
  return NextResponse.json(makeMathCaptcha(), { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const limit = await guard("statehouse", [clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);

  let body: { captchaId?: unknown; answer?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const bypass = process.env.STATEHOUSE_CAPTCHA_DISABLED === "1";
  if (!bypass && !verifyMathCaptcha(body.captchaId, body.answer)) {
    return NextResponse.json(
      { ok: false, error: "Incorrect answer.", hint: "OCR the operands and operator from the image, then compute (÷ yields a whole number)." },
      { status: 403 }
    );
  }
  const res = NextResponse.json({ ok: true, cleared: true });
  res.cookies.set("reg_math_ok", await signSessionCookie("statehouse-math", 20 * 60), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 20 * 60,
  });
  return res;
}
