import { NextRequest, NextResponse } from "next/server";
import { getTop } from "@/lib/server/leaderboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const challenge = req.nextUrl.searchParams.get("challenge") ?? "megacorp";
  const rows = await getTop(challenge, 50);
  return NextResponse.json({ challenge, rows });
}
