import "server-only";
import { scoreDataset } from "./scoring";
import { allEntities, STATEHOUSE_FIELDS, STATEHOUSE_ID_KEY } from "./answer-keys/statehouse";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "statehouse";
type Body = { scrapeToken?: unknown; data?: { entities?: unknown } };

export async function validateStatehouse(teamId: string, teamName: string, body: Body) {
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return { ok: false, error: "Invalid scrapeToken. Open an entity record as your own team to obtain it." };
  }
  const entities = body.data?.entities;
  if (!Array.isArray(entities)) return { ok: false, error: "Body must be { scrapeToken, data: { entities: [...] } }." };
  const ds = scoreDataset(allEntities() as unknown as Record<string, unknown>[], entities as Record<string, unknown>[], STATEHOUSE_ID_KEY, STATEHOUSE_FIELDS);
  const firstSeen = await getFirstSeen(SCOPE, teamId);
  const speedSeconds = firstSeen ? Math.round((Date.now() - firstSeen) / 1000) : null;
  const stealth = await computeStealth(SCOPE, teamId);
  await updateScore(SCOPE, teamId, teamName, { completeness: ds.completeness, accuracy: ds.accuracy, speedSeconds, stealth: stealth.score }, stealth.grade);
  return { ok: true, score: Math.round(ds.completeness * 10000) / 100, completeness: ds.completeness, accuracy: ds.accuracy, matched: ds.matchedRecords, expected: ds.expectedRecords, speedSeconds, stealthGrade: stealth.grade };
}
