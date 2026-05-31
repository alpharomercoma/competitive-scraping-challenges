import { argon2DeriveKey } from "./altcha-argon2";

/**
 * Browser-side ALTCHA solver. Mirrors the server's derivation exactly: for each
 * counter, run Argon2id over nonce‖uint32be(counter) (keyed by salt) and stop
 * when the derived key starts with the published key prefix. The difficulty
 * (memory cost, passes, key length) rides along in the signed challenge, so this
 * stays in lock-step with the server with nothing hard-coded.
 *
 * A scraper does the equivalent with any Argon2id binding (altcha-lib's own
 * `solveChallenge`, or argon2-cffi in Python — see the reference solver). The
 * work is identical either way; memory-hardness is the point.
 */

export type PublicChallenge = {
  parameters: {
    algorithm: string;
    nonce: string;
    salt: string;
    keyPrefix: string;
    memoryCost?: number;
    cost?: number;
    parallelism?: number;
    keyLength?: number;
  };
  signature?: string;
};
export type PowSolution = { counter: number; derivedKey: string; time?: number };

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function bytesToHex(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}
function startsWith(buf: Uint8Array, prefix: Uint8Array): boolean {
  if (prefix.length > buf.length) return false;
  for (let i = 0; i < prefix.length; i++) if (buf[i] !== prefix[i]) return false;
  return true;
}

export async function solvePow(
  challenge: PublicChallenge,
  max = 5_000,
  onProgress?: (counter: number) => void
): Promise<PowSolution | null> {
  const salt = hexToBytes(challenge.parameters.salt);
  const nonce = hexToBytes(challenge.parameters.nonce);
  const prefix = hexToBytes(challenge.parameters.keyPrefix);
  // password buffer = nonce ‖ uint32be(counter), exactly like altcha-lib.
  const buf = new Uint8Array(nonce.length + 4);
  buf.set(nonce, 0);
  const view = new DataView(buf.buffer);
  const t0 = performance.now();
  for (let counter = 0; counter <= max; counter++) {
    view.setUint32(nonce.length, counter, false); // big-endian uint32
    const { derivedKey } = await argon2DeriveKey(challenge.parameters, salt, buf);
    if (startsWith(derivedKey, prefix)) {
      return { counter, derivedKey: bytesToHex(derivedKey), time: Math.round(performance.now() - t0) };
    }
    if (onProgress) onProgress(counter);
  }
  return null;
}
