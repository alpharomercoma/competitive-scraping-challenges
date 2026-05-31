import { describe, it, expect } from "vitest";
import { scrapeNonce } from "@/lib/tokens";
import { validateSpecimen } from "@/lib/server/validate-specimen";
import { validateSyndicate } from "@/lib/server/validate-syndicate";
import { matchTranscript, audioVariantForTeam } from "@/lib/server/answer-keys/syndicate";
import { assessFingerprint } from "@/lib/server/fingerprint";
import audioData from "@/data/syndicate-audio.json";
import { validateSalvage } from "@/lib/server/validate-salvage";
import { validateCasino } from "@/lib/server/validate-casino";
import { validateAsic } from "@/lib/server/validate-asic";
import { validateStatehouse } from "@/lib/server/validate-statehouse";
import { WRECKS } from "@/lib/server/answer-keys/salvage";

// On-the-fly challenges: keep the test sets small + deterministic.
process.env.STATEHOUSE_COUNT = "80";
process.env.CASINO_COUNT = "60";
process.env.SPECIMEN_COUNT = "60";
process.env.ASIC_COUNT = "60";
process.env.SYNDICATE_COUNT = "60";
const { allEntities } = await import("@/lib/server/answer-keys/statehouse");
const { allBets } = await import("@/lib/server/answer-keys/casino");
const { allSpecimens } = await import("@/lib/server/answer-keys/specimen");
const { allLots } = await import("@/lib/server/answer-keys/asic");
const { allMembers } = await import("@/lib/server/answer-keys/syndicate");
const ENTITIES = allEntities();
const BETS = allBets();
const SPECIMENS = allSpecimens();
const LOTS = allLots();
const SYNDICATE_MEMBERS = allMembers();

describe("new-site validators score full datasets (no trivia gate)", () => {
  it("salvage: full canonical wrecks -> 100% (coords + hover manifest)", async () => {
    const t = "team-salv";
    const r = await validateSalvage(t, "S", { scrapeToken: scrapeNonce("salvage", t), data: { wrecks: WRECKS } });
    expect(r.ok).toBe(true);
    expect(r.completeness).toBe(1);
  });
  it("casino: full ledger -> 100% (OCR player/payout)", async () => {
    const t = "team-cas";
    const r = await validateCasino(t, "C", { scrapeToken: scrapeNonce("casino", t), data: { bets: BETS } });
    expect(r.ok).toBe(true);
    expect(r.completeness).toBe(1);
  });
  it("asic: full lots -> 100% (nested settlement + OCR receipt)", async () => {
    const t = "team-asic";
    const r = await validateAsic(t, "A", { scrapeToken: scrapeNonce("asic", t), data: { lots: LOTS } });
    expect(r.ok).toBe(true);
    expect(r.completeness).toBe(1);
  });
  it("statehouse: full registry -> 100% (table + detail + OCR agent email)", async () => {
    const t = "team-sh";
    const r = await validateStatehouse(t, "SH", { scrapeToken: scrapeNonce("statehouse", t), data: { entities: ENTITIES } });
    expect(r.ok).toBe(true);
    expect(r.completeness).toBe(1);
  });
  it("statehouse: rejects a wrong scrapeToken", async () => {
    const r = await validateStatehouse("team-sh", "SH", { scrapeToken: "nope", data: { entities: ENTITIES } });
    expect(r.ok).toBe(false);
  });
  it("rejects a wrong scrapeToken (no trivia/intel needed anymore)", async () => {
    const r = await validateSalvage("team-salv", "S", { scrapeToken: "x", data: { wrecks: WRECKS } });
    expect(r.ok).toBe(false);
  });
});

describe("validateSpecimen (nested dossier + OCR fields)", () => {
  const team = "team-spec";
  const nonce = scrapeNonce("specimen", team);

  it("scores 100% when submitting the full canonical dataset (incl. nested dossier)", async () => {
    const r = await validateSpecimen(team, "SpecTeam", {
      scrapeToken: nonce,
      data: { specimens: SPECIMENS },
    });
    expect(r.ok).toBe(true);
    expect(r.completeness).toBe(1);
    expect(r.matched).toBe(SPECIMENS.length);
  });

  it("drops completeness when the deeply-nested dossier fields are missing", async () => {
    const stripped = SPECIMENS.map((s) => ({
      uuid: s.uuid, designation: s.designation, className: s.className,
      threatLevel: s.threatLevel, status: s.status, coreTemp: s.coreTemp, fieldStrength: s.fieldStrength,
      // dossier (containment.*) omitted -> the 2 hidden-API fields score 0
    }));
    const r = await validateSpecimen(team, "SpecTeam", { scrapeToken: nonce, data: { specimens: stripped } });
    // 6 of 8 fields present -> ~0.75 (a touch higher: the few records whose
    // dossier protocol is empty in the ground truth correctly score that field
    // as matched-empty, so omitting it isn't penalized for them).
    expect(r.completeness).toBeGreaterThan(0.74);
    expect(r.completeness).toBeLessThan(0.80);
  });

  it("rejects a wrong scrapeToken", async () => {
    const r = await validateSpecimen(team, "SpecTeam", { scrapeToken: "nope", data: { specimens: SPECIMENS } });
    expect(r.ok).toBe(false);
  });
});

describe("validateSyndicate (incl. audio-gated inner circle)", () => {
  const team = "team-syn";
  const nonce = scrapeNonce("syndicate", team);

  it("scores 100% with the full roster (outer + inner circle)", async () => {
    const r = await validateSyndicate(team, "SynTeam", {
      scrapeToken: nonce,
      data: { members: SYNDICATE_MEMBERS },
    });
    expect(r.ok).toBe(true);
    expect(r.completeness).toBe(1);
    expect(r.matched).toBe(SYNDICATE_MEMBERS.length);
  });

  it("caps completeness if you skip the inner circle (the audio-gated members)", async () => {
    const outer = SYNDICATE_MEMBERS.filter((m) => m.rank !== "Underboss" && m.rank !== "Boss");
    const r = await validateSyndicate(team, "SynTeam", { scrapeToken: nonce, data: { members: outer } });
    expect(r.completeness).toBeCloseTo(outer.length / SYNDICATE_MEMBERS.length, 2);
    expect(r.completeness).toBeLessThan(1);
  });
});

describe("matchTranscript (Site 2 audio gate)", () => {
  const v = 0;
  const words: string[] = (audioData as { variant: number; words: string[] }[]).find((a) => a.variant === v)!.words;

  it("unlocks on an exact transcription", () => {
    expect(matchTranscript(v, words.join(" ")).ok).toBe(true);
  });

  it("tolerates an imperfect STT pass (one mangled word + noise punctuation)", () => {
    // mangle the last word, add filler — still >=75% recognized
    const noisy = `"${words[0]}", ${words[1]}. ${words[2]}... blarg`;
    expect(matchTranscript(v, noisy).ok).toBe(true);
  });

  it("rejects when too few words are recognized", () => {
    expect(matchTranscript(v, "hello there general").ok).toBe(false);
  });

  it("assigns a stable per-team audio variant", () => {
    expect(audioVariantForTeam("team-abc")).toBe(audioVariantForTeam("team-abc"));
  });
});

describe("assessFingerprint (Site 3 gate)", () => {
  function h(obj: Record<string, string>): Headers {
    const x = new Headers();
    for (const [k, v] of Object.entries(obj)) x.set(k, v);
    return x;
  }

  it("blocks a naive python-requests client", () => {
    expect(assessFingerprint(h({ "user-agent": "python-requests/2.31", "accept-language": "en" })).trusted).toBe(false);
  });

  it("blocks a headless browser UA", () => {
    expect(assessFingerprint(h({ "user-agent": "Mozilla/5.0 HeadlessChrome/124", "accept-language": "en" })).trusted).toBe(false);
  });

  it("blocks a client with no Accept-Language", () => {
    expect(assessFingerprint(h({ "user-agent": "Mozilla/5.0 ... Chrome/124 Safari/537.36" })).trusted).toBe(false);
  });

  it("passes a realistic browser fingerprint (curl_cffi impersonation)", () => {
    const v = assessFingerprint(h({
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "accept-language": "en-US,en;q=0.9",
      accept: "text/html",
    }));
    expect(v.trusted).toBe(true);
  });
});
