import { NextRequest, NextResponse } from "next/server";
import { registerAccount } from "@/lib/server/megacorp-account";
import { verifyCaptcha } from "@/lib/server/megacorp-captcha";
import { usingRealEmail } from "@/lib/server/mail";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limit = await guard("megacorp", [clientIp(req)]);
  if (!limit.ok) return limitResponse(limit);
  let body: { email?: unknown; password?: unknown; captchaId?: unknown; captchaText?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  // Signup CAPTCHA must be solved first (OCR the SVG). CAPTCHA_DISABLED=1 skips
  // it for our own screenshot/solver harnesses (never set in production).
  if (process.env.CAPTCHA_DISABLED !== "1" && !(await verifyCaptcha(String(body.captchaId ?? ""), String(body.captchaText ?? "")))) {
    return NextResponse.json({ error: "CAPTCHA failed. Fetch a fresh one from /api/megacorp/account/captcha, OCR it, and submit captchaId + captchaText." }, { status: 400 });
  }

  const r = await registerAccount(String(body.email ?? ""), String(body.password ?? ""));
  if (!r.ok) return NextResponse.json(r, { status: 400 });
  const delivery = usingRealEmail() ? "smtp" : "inbox";
  return NextResponse.json({
    ok: true,
    delivery,
    next: delivery === "smtp"
      ? "A real email was sent — read the 6-digit code in your burner inbox, then verify."
      : "No external email configured: your code was delivered to the self-hosted inbox (GET /api/mail/inbox?address=). Read it, then verify.",
  });
}
