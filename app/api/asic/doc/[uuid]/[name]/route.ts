import { NextRequest } from "next/server";
import { getLot } from "@/lib/server/answer-keys/asic";
import { renderRows, svgResponse } from "@/lib/server/svg-image";

export const runtime = "nodejs";

/**
 * A named settlement document — rendered on the fly as a scanned SVG (glyph
 * outlines, no literal text). Each document carries different OCR-only fields,
 * so the marketplace scales with zero committed files.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ uuid: string; name: string }> }) {
  const { uuid, name } = await ctx.params;
  const l = getLot(uuid);
  if (!l) return new Response("not found", { status: 404 });
  const doc = decodeURIComponent(name);

  let title: string;
  let rows: [string, string][];
  if (doc.startsWith("settlement-receipt")) {
    title = "SETTLEMENT RECEIPT";
    rows = [["HAMMER", `$${l.docs.receipt.hammerPriceUsd.toLocaleString()}`], ["SERIAL", l.docs.receipt.serial]];
  } else if (doc.startsWith("chain-of-custody")) {
    title = "CHAIN OF CUSTODY";
    rows = [["CUSTODIAN", l.docs.custody.custodian.toUpperCase()], ["ORIGIN", l.docs.custody.originFacility.toUpperCase()]];
  } else if (doc.startsWith("spec-sheet")) {
    title = "SPEC SHEET";
    rows = [["RATED", `${l.docs.spec.ratedTflops} TFLOPS`], ["POWER", `${l.docs.spec.powerKw} kW`]];
  } else {
    return new Response("unknown document", { status: 404 });
  }
  return svgResponse(renderRows(rows, `asic-doc:${uuid}:${doc}`, "receipt", { title }));
}
