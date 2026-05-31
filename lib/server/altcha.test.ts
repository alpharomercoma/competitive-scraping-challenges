import { describe, it, expect } from "vitest";
import { solveChallenge } from "altcha-lib";
import { argon2DeriveKey } from "../altcha-argon2";
import { createPowChallenge, verifyPow } from "./altcha";

// Argon2id is memory-hard (~60 ms/attempt), so a full solve is a few seconds —
// give these generous timeouts.
describe("casino proof-of-work (ALTCHA · Argon2id)", () => {
  it("a brute-forced solution verifies (the scraper path)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const challenge = await createPowChallenge(now);
    expect(challenge.parameters.algorithm).toBe("ARGON2ID");
    expect(challenge.parameters.memoryCost).toBeGreaterThanOrEqual(8);
    // A scraper solves it exactly like altcha-lib's own solver, with our KDF.
    const sol = await solveChallenge({ challenge, deriveKey: argon2DeriveKey, timeout: 30_000 });
    expect(sol).not.toBeNull();
    const verdict = await verifyPow(challenge, sol!, now + 1);
    expect(verdict.ok).toBe(true);
  }, 30_000);

  it("rejects an expired challenge", async () => {
    const now = Math.floor(Date.now() / 1000);
    const challenge = await createPowChallenge(now);
    const sol = await solveChallenge({ challenge, deriveKey: argon2DeriveKey, timeout: 30_000 });
    const verdict = await verifyPow(challenge, sol!, now + 10_000); // long past TTL
    expect(verdict.ok).toBe(false);
    expect(verdict.reason).toBe("expired");
  }, 30_000);

  it("rejects a wrong counter", async () => {
    const now = Math.floor(Date.now() / 1000);
    const challenge = await createPowChallenge(now);
    const verdict = await verifyPow(challenge, { counter: 999_999, derivedKey: "00" }, now + 1);
    expect(verdict.ok).toBe(false);
  }, 15_000);
});
