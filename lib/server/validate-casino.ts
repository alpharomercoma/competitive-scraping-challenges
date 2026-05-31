import "server-only";
import { scoreDataset } from "./scoring";
import { allBets, CASINO_FIELDS, CASINO_ID_KEY } from "./answer-keys/casino";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "casino";
type Body = { scrapeToken?: unknown; data?: { bets?: unknown } };

export async function validateCasino(teamId: string, teamName: string, body: Body) {
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return { ok: false, error: "Invalid scrapeToken. Scrape a ledger entry as your own team to obtain it." };
  }
  const bets = body.data?.bets;
  if (!Array.isArray(bets)) return { ok: false, error: "Body must be { scrapeToken, data: { bets: [...] } }." };
  const ds = scoreDataset(allBets() as unknown as Record<string, unknown>[], bets as Record<string, unknown>[], CASINO_ID_KEY, CASINO_FIELDS);
  const firstSeen = await getFirstSeen(SCOPE, teamId);
  const speedSeconds = firstSeen ? Math.round((Date.now() - firstSeen) / 1000) : null;
  const stealth = await computeStealth(SCOPE, teamId);
  await updateScore(SCOPE, teamId, teamName, { completeness: ds.completeness, accuracy: ds.accuracy, speedSeconds, stealth: stealth.score }, stealth.grade);
  return { ok: true, score: Math.round(ds.completeness * 10000) / 100, completeness: ds.completeness, accuracy: ds.accuracy, matched: ds.matchedRecords, expected: ds.expectedRecords, speedSeconds, stealthGrade: stealth.grade };
}
