import "server-only";
import { scoreDataset } from "./scoring";
import { allLots, ASIC_FIELDS, ASIC_ID_KEY } from "./answer-keys/asic";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "asic";
type Body = { scrapeToken?: unknown; data?: { lots?: unknown } };

export async function validateAsic(teamId: string, teamName: string, body: Body) {
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return { ok: false, error: "Invalid scrapeToken. Scrape a lot as your own team to obtain it." };
  }
  const lots = body.data?.lots;
  if (!Array.isArray(lots)) return { ok: false, error: "Body must be { scrapeToken, data: { lots: [...] } }." };
  const ds = scoreDataset(allLots() as unknown as Record<string, unknown>[], lots as Record<string, unknown>[], ASIC_ID_KEY, ASIC_FIELDS);
  const firstSeen = await getFirstSeen(SCOPE, teamId);
  const speedSeconds = firstSeen ? Math.round((Date.now() - firstSeen) / 1000) : null;
  const stealth = await computeStealth(SCOPE, teamId);
  await updateScore(SCOPE, teamId, teamName, { completeness: ds.completeness, accuracy: ds.accuracy, speedSeconds, stealth: stealth.score }, stealth.grade);
  return { ok: true, score: Math.round(ds.completeness * 10000) / 100, completeness: ds.completeness, accuracy: ds.accuracy, matched: ds.matchedRecords, expected: ds.expectedRecords, speedSeconds, stealthGrade: stealth.grade };
}
