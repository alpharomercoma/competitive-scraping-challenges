import { NextRequest } from "next/server";
import { getSpecimen } from "@/lib/server/answer-keys/specimen";
import { renderRows, svgResponse } from "@/lib/server/svg-image";

export const runtime = "nodejs";

/**
 * The "containment vitals" chart — rendered on the fly as a messy scanned SVG
 * (glyph outlines, no literal text). coreTemp / fieldStrength are OCR-only and
 * may be redacted ("——"), so the registry scales with zero committed images.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await ctx.params;
  const s = getSpecimen(uuid);
  if (!s) return new Response("not found", { status: 404 });
  const svg = renderRows(
    [
      ["CORE TEMP", s.coreTemp == null ? "—— C" : `${s.coreTemp} C`],
      ["FIELD STRENGTH", s.fieldStrength == null ? "—— mHz" : `${s.fieldStrength} mHz`],
    ],
    `specimen:${uuid}`,
    "chart",
    { title: `CONTAINMENT VITALS — ${s.designation}`, watermark: "REVIEW DUE" }
  );
  return svgResponse(svg);
}
