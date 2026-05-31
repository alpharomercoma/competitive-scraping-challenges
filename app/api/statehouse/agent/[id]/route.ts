import { NextRequest } from "next/server";
import { getEntity } from "@/lib/server/answer-keys/statehouse";
import { renderStamp, svgResponse } from "@/lib/server/svg-image";

export const runtime = "nodejs";

/**
 * The registered-agent "Email of Record" — rendered on the fly as a distorted
 * SVG (glyph outlines, no literal text), so the email is OCR-only and the
 * registry needs zero committed image files at any scale.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const e = getEntity(id);
  if (!e) return new Response("not found", { status: 404 });
  return svgResponse(renderStamp(e.agentEmail, `statehouse:${id}`, "paper"));
}
