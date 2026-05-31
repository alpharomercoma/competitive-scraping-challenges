import "server-only";
import { scoreDataset } from "./scoring";
import {
  allMembers,
  SYNDICATE_FIELDS,
  SYNDICATE_ID_KEY,
} from "./answer-keys/syndicate";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "syndicate";

export type SyndicateResult = {
  ok: boolean;
  error?: string;
  score?: number;
  completeness?: number;
  accuracy?: number;
  matched?: number;
  expected?: number;
  speedSeconds?: number | null;
  stealthGrade?: string;
};

type Body = { scrapeToken?: unknown; data?: { members?: unknown } };

export async function validateSyndicate(
  teamId: string,
  teamName: string,
  body: Body
): Promise<SyndicateResult> {
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return { ok: false, error: "Invalid or missing scrapeToken. Scrape a member dossier as your own team to obtain it." };
  }
  const members = body.data?.members;
  if (!Array.isArray(members)) {
    return { ok: false, error: "Body must be { scrapeToken, data: { members: [...] } }." };
  }

  const ds = scoreDataset(
    allMembers() as unknown as Record<string, unknown>[],
    members as Record<string, unknown>[],
    SYNDICATE_ID_KEY,
    SYNDICATE_FIELDS
  );

  const firstSeen = await getFirstSeen(SCOPE, teamId);
  const speedSeconds = firstSeen ? Math.round((Date.now() - firstSeen) / 1000) : null;
  const stealth = await computeStealth(SCOPE, teamId);

  await updateScore(
    SCOPE,
    teamId,
    teamName,
    { completeness: ds.completeness, accuracy: ds.accuracy, speedSeconds, stealth: stealth.score },
    stealth.grade
  );

  return {
    ok: true,
    score: Math.round(ds.completeness * 10000) / 100,
    completeness: ds.completeness,
    accuracy: ds.accuracy,
    matched: ds.matchedRecords,
    expected: ds.expectedRecords,
    speedSeconds,
    stealthGrade: stealth.grade,
  };
}
