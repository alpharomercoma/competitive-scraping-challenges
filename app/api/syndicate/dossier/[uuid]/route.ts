import { NextRequest } from "next/server";
import { getMember } from "@/lib/server/answer-keys/syndicate";
import { renderRows, svgResponse } from "@/lib/server/svg-image";

export const runtime = "nodejs";

/**
 * The scanned member dossier — rendered on the fly as an aged-paper SVG (glyph
 * outlines, no literal text). realName + bounty are OCR-only, so the registry
 * scales with zero committed files.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await ctx.params;
  const m = getMember(uuid);
  if (!m) return new Response("not found", { status: 404 });
  const svg = renderRows(
    [["REAL NAME", m.realName.toUpperCase()], ["STANDING BOUNTY", `$${m.bounty.toLocaleString()}`]],
    `syndicate:${uuid}`,
    "dossier",
    { title: `SYNDICATE DOSSIER — ${m.codename}` }
  );
  return svgResponse(svg);
}
