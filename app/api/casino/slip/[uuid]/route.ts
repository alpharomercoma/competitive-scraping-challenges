import { NextRequest } from "next/server";
import { getBet } from "@/lib/server/answer-keys/casino";
import { renderRows, svgResponse } from "@/lib/server/svg-image";

export const runtime = "nodejs";

/**
 * The "Eye in the Sky" surveillance comp slip — rendered on the fly as a
 * watermarked SVG (glyph outlines, no literal text). playerId + payout are
 * OCR-only, so the ledger scales to any size with zero committed images.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await ctx.params;
  const b = getBet(uuid);
  if (!b) return new Response("not found", { status: 404 });
  const svg = renderRows(
    [["PLAYER", b.playerId], ["PAYOUT", `$${b.payoutUsd.toLocaleString()}`]],
    `casino:${uuid}`,
    "slip",
    { title: "⬤ EYE IN THE SKY — COMP SLIP", watermark: "SURVEILLANCE" }
  );
  return svgResponse(svg);
}
