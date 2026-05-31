import "server-only";
import { NextRequest } from "next/server";
import { verifySessionCookie } from "../tokens";
import { PARTNER_HOTELS, REQUIRED_LOCALE, REQUIRED_TZ } from "../casino";

/**
 * The "Pit Boss Heuristics" trust chain. To reach the ledger a client must look
 * like a legit US tourist who browsed the partner hotels first:
 *  - en-US Accept-Language (fingerprint)
 *  - tz cookie = America/Los_Angeles (fingerprint — set from Intl, or spoofed)
 *  - a comp cookie from EACH partner hotel (cookie prefetch / trust-building)
 *  - floor_ok (passed the behavioral "floor surveillance" gate)
 *  - pow_ok (solved the ALTCHA proof-of-work "cage clearance")
 */
export async function checkCasinoAccess(req: NextRequest): Promise<{ ok: boolean; missing: string[] }> {
  const missing: string[] = [];

  const lang = req.headers.get("accept-language") ?? "";
  if (!lang.toLowerCase().includes(REQUIRED_LOCALE.toLowerCase())) missing.push(`locale!=${REQUIRED_LOCALE}`);

  const tz = req.cookies.get("tz")?.value ?? req.headers.get("x-tz") ?? "";
  if (tz !== REQUIRED_TZ) missing.push(`timezone!=${REQUIRED_TZ}`);

  for (const hotel of PARTNER_HOTELS) {
    const c = req.cookies.get(`comp_${hotel}`)?.value;
    if (!(await verifySessionCookie(c, `casino-comp-${hotel}`))) missing.push(`comp:${hotel}`);
  }

  const floor = req.cookies.get("floor_ok")?.value;
  if (!(await verifySessionCookie(floor, "casino-floor"))) missing.push("floor-surveillance");

  const pow = req.cookies.get("pow_ok")?.value;
  if (!(await verifySessionCookie(pow, "casino-pow"))) missing.push("proof-of-work");

  return { ok: missing.length === 0, missing };
}
