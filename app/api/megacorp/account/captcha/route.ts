import { NextResponse } from "next/server";
import { makeCaptcha } from "@/lib/server/megacorp-captcha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Issues a random signup CAPTCHA from the pool (PNG image, no key). */
export async function GET() {
  return NextResponse.json(makeCaptcha());
}
