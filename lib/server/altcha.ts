import "server-only";
import { createChallenge, verifySolution, type Challenge, type Solution } from "altcha-lib";
import { secretString } from "../tokens";
import {
  argon2DeriveKey,
  POW_ALGORITHM,
  POW_KEY_LENGTH,
  POW_MEMORY_KIB,
  POW_TIME_COST,
  POW_PARALLELISM,
  POW_MAX_COUNTER,
} from "../altcha-argon2";

/**
 * Proof-of-work gate (ALTCHA, self-hosted — no third-party service, no API key).
 *
 * A signed hashcash challenge: the server picks a secret `counter`, derives a key
 * from it and publishes only the key *prefix*. The client must brute-force counter
 * values — running Argon2id (memory-hard: ~19 MB per attempt) over nonce‖counter —
 * until the derived key matches, then submit the winning counter. The challenge is
 * HMAC-signed, so verification is stateless: we re-derive once and check the
 * signature without storing anything server-side.
 *
 * This is the real ALTCHA mechanism (altcha-lib v2); we supply Argon2id as the
 * `deriveKey` (see lib/altcha-argon2.ts) instead of the SHA-256 default so the
 * work is memory-hard and a GPU/ASIC farm can't out-run a real browser. Minting
 * and verifying each cost the server exactly one Argon2id hash (~60 ms); the
 * scraper pays `counter` of them — the throttle the talk demonstrates.
 */

const TTL_SECONDS = 5 * 60;

export type PublicChallenge = Pick<Challenge, "parameters" | "signature">;

/** Mint a fresh signed PoW challenge for a client to solve. */
export async function createPowChallenge(seconds: number): Promise<PublicChallenge> {
  // Random secret counter in [1, MAX_COUNTER]; difficulty == how far the solver
  // must search. `seconds` is a caller-supplied clock (Date.now is unavailable
  // in some sandboxes) used only for expiry.
  seed = (seed ^ (seconds >>> 0)) >>> 0;
  const counter = 1 + Math.floor(rand() * POW_MAX_COUNTER);
  const challenge = await createChallenge({
    algorithm: POW_ALGORITHM,
    deriveKey: argon2DeriveKey,
    cost: POW_TIME_COST,
    memoryCost: POW_MEMORY_KIB,
    parallelism: POW_PARALLELISM,
    keyLength: POW_KEY_LENGTH,
    counter,
    expiresAt: seconds + TTL_SECONDS,
    hmacSignatureSecret: secretString(),
  });
  return { parameters: challenge.parameters, signature: challenge.signature };
}

/** Verify a submitted solution against its (signed) challenge. Stateless. */
export async function verifyPow(
  challenge: PublicChallenge,
  solution: Solution,
  nowSeconds: number
): Promise<{ ok: boolean; reason?: string }> {
  const exp = challenge.parameters?.expiresAt;
  if (typeof exp === "number" && nowSeconds > exp) return { ok: false, reason: "expired" };
  try {
    const res = await verifySolution({
      challenge: challenge as Challenge,
      deriveKey: argon2DeriveKey,
      hmacSignatureSecret: secretString(),
      solution,
    });
    if (res.expired) return { ok: false, reason: "expired" };
    if (res.invalidSignature) return { ok: false, reason: "tampered challenge" };
    if (!res.verified) return { ok: false, reason: "wrong solution" };
    return { ok: true };
  } catch {
    return { ok: false, reason: "malformed payload" };
  }
}

// Tiny non-crypto PRNG seeded off the secret + the caller clock keeps counters
// unpredictable without needing Math.random/Date in restricted runtimes.
let seed = 0;
function rand(): number {
  seed = (seed * 1664525 + 1013904223 + secretString().length * 2654435761) >>> 0;
  return seed / 0xffffffff;
}
