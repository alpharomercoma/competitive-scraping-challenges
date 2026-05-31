import "server-only";
import { scoreDataset } from "./scoring";
import {
  MEGACORP_LISTINGS,
  MEGACORP_FIELDS,
  MEGACORP_ID_KEY,
} from "./answer-keys/megacorp";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "megacorp";

export type SubmitResult = {
  ok: boolean;
  error?: string;
  score?: number;
  completeness?: number;
  accuracy?: number;
  matched?: number;
  expected?: number;
  speedSeconds?: number | null;
  stealthGrade?: string;
  stealthSignals?: string[];
};

type Body = { scrapeToken?: unknown; data?: { jobs?: unknown } };

export async function validateMegacorp(
  teamId: string,
  teamName: string,
  body: Body
): Promise<SubmitResult> {
  // Anti-cheat: must include this team's own scrape nonce.
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return {
      ok: false,
      error:
        "Invalid or missing scrapeToken. Scrape a job detail page as your own team to obtain it.",
    };
  }

  const jobs = body.data?.jobs;
  if (!Array.isArray(jobs)) {
    return { ok: false, error: "Body must be { scrapeToken, data: { jobs: [...] } }." };
  }

  const ds = scoreDataset(
    MEGACORP_LISTINGS as unknown as Record<string, unknown>[],
    jobs as Record<string, unknown>[],
    MEGACORP_ID_KEY,
    MEGACORP_FIELDS
  );

  const firstSeen = await getFirstSeen(SCOPE, teamId);
  const speedSeconds = firstSeen ? Math.round((Date.now() - firstSeen) / 1000) : null;

  const stealth = await computeStealth(SCOPE, teamId);

  await updateScore(
    SCOPE,
    teamId,
    teamName,
    {
      completeness: ds.completeness,
      accuracy: ds.accuracy,
      speedSeconds,
      stealth: stealth.score,
    },
    stealth.grade
  );

  return {
    ok: true,
    score: Math.round(ds.completeness * 10000) / 100, // percentage
    completeness: ds.completeness,
    accuracy: ds.accuracy,
    matched: ds.matchedRecords,
    expected: ds.expectedRecords,
    speedSeconds,
    stealthGrade: stealth.grade,
    stealthSignals: stealth.signals,
  };
}
