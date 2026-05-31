import { NextRequest } from "next/server";
import { getLot } from "@/lib/server/answer-keys/asic";
import { renderStamp, svgResponse } from "@/lib/server/svg-image";

export const runtime = "nodejs";

/** Per-lot arithmetic gate "a + b = ?" — runtime SVG (glyph outlines). OCR it,
 *  add, and pass ?a=<answer> to unlock the lot detail. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await ctx.params;
  const l = getLot(uuid);
  if (!l) return new Response("not found", { status: 404 });
  return svgResponse(renderStamp(`${l.gate.a} + ${l.gate.b} = ?`, `asic-gate:${uuid}`, "paper"));
}
