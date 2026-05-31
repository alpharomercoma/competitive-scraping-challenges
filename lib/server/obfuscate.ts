import "server-only";

/**
 * On-the-fly response obfuscation. Real anti-scraping APIs don't hand you clean
 * JSON in the Network tab — they return encoded/encrypted blobs you must decode.
 * Encoding happens per-request (server-generated), so the raw payload is opaque.
 *
 * Kept reversible (not real crypto) so it's solvable:
 *  - b64Json: base64 of the JSON (the "hard" tier — Specimen).
 *  - xorB64:  base64 of (JSON XOR key) (the "hardest" tier — ASIC; key = lot id).
 * Payloads obfuscated this way are ASCII-only, so a browser `atob` + charCode XOR
 * round-trips cleanly client-side too.
 */

export function b64Json(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function xorB64(obj: unknown, key: string): string {
  const data = Buffer.from(JSON.stringify(obj), "utf8");
  const k = Buffer.from(key, "utf8");
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] ^ k[i % k.length];
  return out.toString("base64");
}
