import { NextRequest, NextResponse } from "next/server";
import { getInbox } from "@/lib/server/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The self-hosted burner inbox. Scrape your verification code from here. */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address) {
    return NextResponse.json({ error: "Provide ?address=<your-burner-email>." }, { status: 400 });
  }
  const messages = await getInbox(address);
  return NextResponse.json({ address, count: messages.length, messages });
}
