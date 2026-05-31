import { argon2id } from "hash-wasm";

/**
 * Argon2id key-derivation for the ALTCHA proof-of-work, shared verbatim by the
 * server (mint + verify) and the browser/scraper (solve) so every side computes
 * the identical hash. Plugs into altcha-lib's real challenge machinery as its
 * `deriveKey` function — we only swap the KDF, ALTCHA still does the signing,
 * key-prefix and stateless verification.
 *
 * Why Argon2id over the SHA-256 default: SHA is GPU/ASIC-friendly, so a bot farm
 * solves it far faster than a real visitor's browser. Argon2id is memory-hard —
 * each attempt must allocate ~19 MB of RAM — which collapses that asymmetry. The
 * cost is one WASM dependency (`hash-wasm`, no native bindings) that runs the
 * same in Node and the browser, since `node:crypto.argon2` only exists on the
 * bleeding-edge Node 24+ runtime and not on Vercel today.
 */

// OWASP's baseline Argon2id parameters (m=19456 KiB, t=2, p=1): a defensible
// "real" memory-hard setting that still solves in a couple of seconds. Tunable
// per deployment via env (read server-side when minting); the client just reads
// whatever the signed challenge carries.
export const POW_ALGORITHM = "ARGON2ID";
export const POW_KEY_LENGTH = 32;
export const POW_MEMORY_KIB = Math.max(8, Number(process.env.POW_MEMORY_KIB) || 19456);
export const POW_TIME_COST = Math.max(1, Number(process.env.POW_TIME_COST) || 2);
export const POW_PARALLELISM = Math.max(1, Number(process.env.POW_PARALLELISM) || 1);
/** Search-space ceiling: the solver runs the KDF `counter` times, so this caps
 *  the work (avg ~MAX_COUNTER/2 hashes). At 19 MB that's ~2 s typical. */
export const POW_MAX_COUNTER = Math.max(1, Number(process.env.POW_MAX_COUNTER) || 60);

/** Loosely-typed view of the altcha-lib challenge parameters we read. */
type Params = {
  memoryCost?: number;
  cost?: number;
  parallelism?: number;
  keyLength?: number;
};

/**
 * altcha-lib `DeriveKeyFunction`: hash `password` (nonce ‖ uint32be(counter))
 * with Argon2id, keyed by `salt`, using the difficulty the challenge carries.
 */
export async function argon2DeriveKey(
  parameters: Params,
  salt: Uint8Array,
  password: Uint8Array
): Promise<{ derivedKey: Uint8Array }> {
  const derivedKey = await argon2id({
    password,
    salt,
    parallelism: parameters.parallelism ?? POW_PARALLELISM,
    iterations: parameters.cost ?? POW_TIME_COST,
    memorySize: parameters.memoryCost ?? POW_MEMORY_KIB,
    hashLength: parameters.keyLength ?? POW_KEY_LENGTH,
    outputType: "binary",
  });
  return { derivedKey };
}
