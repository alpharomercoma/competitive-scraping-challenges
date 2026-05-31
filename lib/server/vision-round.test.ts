import { describe, it, expect } from "vitest";
import { buildRound, verifyRoundToken, checkExactSet, type Tile } from "./vision-round";

const CATS = ["bus", "cat", "clock", "boat", "bicycle"];
const POOL: Tile[] = CATS.flatMap((c) =>
  Array.from({ length: 4 }, (_, i) => ({ file: `${c}/${i}.jpg`, category: c, url: `/t/${c}/${i}.jpg` }))
);
const NOW = 1_700_000_000;

describe("vision-round (multi-round CLIP/SigLIP captcha)", () => {
  it("a non-terminal round token round-trips and yields the same correct indices", () => {
    const { round, token, correct } = buildRound("team-1", 1, 3, POOL, NOW);
    expect(round.tiles).toHaveLength(9);
    expect(round.terminal).toBe(false);
    expect(correct.length).toBeGreaterThanOrEqual(1);
    // The correct indices are exactly the tiles whose url is in the target category.
    for (const i of correct) expect(round.tiles[i].url).toContain(`/${round.target}/`);
    const claims = verifyRoundToken(token, NOW + 5);
    expect(claims).not.toBeNull();
    expect(claims!.correct.sort()).toEqual([...correct].sort());
    expect(claims!.target).toBe(round.target);
  });

  it("a terminal round has zero matches (empty selection is correct)", () => {
    const { round, correct } = buildRound("team-1", 3, 3, POOL, NOW);
    expect(round.terminal).toBe(true);
    expect(correct).toEqual([]);
    for (const t of round.tiles) expect(t.url).not.toContain(`/${round.target}/`);
  });

  it("rejects a mutated token", () => {
    const { token } = buildRound("team-1", 1, 3, POOL, NOW);
    const mutated = token.slice(0, -1) + (token.endsWith("a") ? "b" : "a");
    expect(verifyRoundToken(mutated, NOW + 5)).toBeNull();
  });

  it("rejects an expired token", () => {
    const { token } = buildRound("team-1", 1, 3, POOL, NOW);
    expect(verifyRoundToken(token, NOW + 11 * 60)).toBeNull();
  });

  it("checkExactSet is order-insensitive and rejects sub/supersets", () => {
    expect(checkExactSet([2, 0, 5], [5, 2, 0])).toBe(true);
    expect(checkExactSet([0, 2], [0, 2, 5])).toBe(false); // subset
    expect(checkExactSet([0, 2, 5, 7], [0, 2, 5])).toBe(false); // superset
    expect(checkExactSet([], [])).toBe(true); // terminal round
    expect(checkExactSet("nope", [1])).toBe(false);
  });
});
