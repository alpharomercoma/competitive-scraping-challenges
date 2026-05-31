import { NextRequest, NextResponse } from "next/server";
import { createTeam } from "@/lib/server/teams";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Simple team registration → API token. (Email/login lives inside Site 01.) */
export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const limit = await guard("register", [ip]);
  if (!limit.ok) return limitResponse(limit);

  let body: { teamName?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const teamName = typeof body.teamName === "string" ? body.teamName.trim() : "";
  if (teamName.length < 2 || teamName.length > 48) {
    return NextResponse.json({ error: "teamName must be 2–48 characters." }, { status: 400 });
  }
  const { team, token } = await createTeam(teamName);
  return NextResponse.json({
    teamId: team.teamId,
    teamName: team.teamName,
    token,
    hint: "Send this token as 'Authorization: Bearer <token>' to the targets and the submit endpoint.",
  });
}
