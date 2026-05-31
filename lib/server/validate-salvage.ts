import "server-only";
import { scoreDataset } from "./scoring";
import { WRECKS, SALVAGE_FIELDS, SALVAGE_ID_KEY } from "./answer-keys/salvage";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "salvage";

type Body = { scrapeToken?: unknown; data?: { wrecks?: unknown } };

export async function validateSalvage(teamId: string, teamName: string, body: Body) {
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return { ok: false, error: "Invalid scrapeToken. Scrape a wreck record as your own team to obtain it." };
  }
  const wrecks = body.data?.wrecks;
  if (!Array.isArray(wrecks)) {
    return { ok: false, error: "Body must be { scrapeToken, data: { wrecks: [...] } }." };
  }
  const ds = scoreDataset(WRECKS as unknown as Record<string, unknown>[], wrecks as Record<string, unknown>[], SALVAGE_ID_KEY, SALVAGE_FIELDS);
  const firstSeen = await getFirstSeen(SCOPE, teamId);
  const speedSeconds = firstSeen ? Math.round((Date.now() - firstSeen) / 1000) : null;
  const stealth = await computeStealth(SCOPE, teamId);
  await updateScore(SCOPE, teamId, teamName, { completeness: ds.completeness, accuracy: ds.accuracy, speedSeconds, stealth: stealth.score }, stealth.grade);
  return {
    ok: true,
    score: Math.round(ds.completeness * 10000) / 100,
    completeness: ds.completeness, accuracy: ds.accuracy,
    matched: ds.matchedRecords, expected: ds.expectedRecords,
    speedSeconds, stealthGrade: stealth.grade,
  };
}
