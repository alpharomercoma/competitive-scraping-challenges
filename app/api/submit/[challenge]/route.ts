import { NextRequest, NextResponse } from "next/server";
import { requireTeam } from "@/lib/server/teams";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { validateMegacorp } from "@/lib/server/validate-megacorp";
import { validateSyndicate } from "@/lib/server/validate-syndicate";
import { validateSpecimen } from "@/lib/server/validate-specimen";
import { validateSalvage } from "@/lib/server/validate-salvage";
import { validateCasino } from "@/lib/server/validate-casino";
import { validateAsic } from "@/lib/server/validate-asic";
import { validateStatehouse } from "@/lib/server/validate-statehouse";

export const runtime = "nodejs";
export const maxDuration = 60; // scoring large payloads

const VALIDATORS: Record<
  string,
  (teamId: string, teamName: string, body: never) => Promise<{ ok: boolean; error?: string }>
> = {
  megacorp: validateMegacorp as never,
  syndicate: validateSyndicate as never,
  specimen: validateSpecimen as never,
  salvage: validateSalvage as never,
  casino: validateCasino as never,
  asic: validateAsic as never,
  statehouse: validateStatehouse as never,
};

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ challenge: string }> }
) {
  const { challenge } = await ctx.params;
  const validate = VALIDATORS[challenge];
  if (!validate) {
    return NextResponse.json({ error: `Unknown challenge '${challenge}'.` }, { status: 404 });
  }

  const team = await requireTeam(req);
  if (!team) {
    return NextResponse.json(
      { error: "Missing or invalid team token. Register first and send 'Authorization: Bearer <token>'." },
      { status: 401 }
    );
  }

  const ip = clientIp(req);
  const limit = await guard("submit", [team.teamId, ip]);
  if (!limit.ok) return limitResponse(limit);

  let body: never;
  try {
    body = (await req.json()) as never;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = (await validate(team.teamId, team.teamName, body)) as {
    ok: boolean;
    matched?: number;
    expected?: number;
  } & Record<string, unknown>;

  // The submission is validated as one whole JSON dataset. Flag incomplete dumps.
  if (result.ok && typeof result.matched === "number" && typeof result.expected === "number" && result.matched < result.expected) {
    result.incomplete = true;
    result.note = `Scored ${result.matched}/${result.expected} records. Submit the COMPLETE dataset in one JSON for full marks.`;
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
