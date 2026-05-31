import "server-only";
import { scoreDataset } from "./scoring";
import { allSpecimens, SPECIMEN_FIELDS, SPECIMEN_ID_KEY } from "./answer-keys/specimen";
import { getFirstSeen } from "./teams";
import { computeStealth } from "./stealth";
import { updateScore } from "./leaderboard";
import { scrapeNonce } from "../tokens";

const SCOPE = "specimen";

export type SpecimenResult = {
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

type Body = { scrapeToken?: unknown; data?: { specimens?: unknown } };

export async function validateSpecimen(
  teamId: string,
  teamName: string,
  body: Body
): Promise<SpecimenResult> {
  if (body.scrapeToken !== scrapeNonce(SCOPE, teamId)) {
    return { ok: false, error: "Invalid or missing scrapeToken. Scrape a specimen profile as your own team to obtain it." };
  }
  const specimens = body.data?.specimens;
  if (!Array.isArray(specimens)) {
    return { ok: false, error: "Body must be { scrapeToken, data: { specimens: [...] } }." };
  }

  const ds = scoreDataset(
    allSpecimens() as unknown as Record<string, unknown>[],
    specimens as Record<string, unknown>[],
    SPECIMEN_ID_KEY,
    SPECIMEN_FIELDS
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
