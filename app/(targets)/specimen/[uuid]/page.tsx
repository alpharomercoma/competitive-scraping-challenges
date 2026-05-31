import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getSpecimen } from "@/lib/server/answer-keys/specimen";
import { chartPath } from "@/lib/specimen";
import VisionWall from "../VisionWall";

export const dynamic = "force-dynamic";

export default async function SpecimenDetail({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const s = getSpecimen(uuid);
  if (!s) notFound();

  const cookieStore = await cookies();

  const team = await teamFromToken(cookieStore.get("spec_team")?.value ?? null);
  if (team) {
    await recordFirstSeen("specimen", team.teamId);
    await recordHit("specimen", team.teamId);
  }
  const nonce = team ? scrapeNonce("specimen", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/specimen" className="font-mono text-[11px] uppercase tracking-wider text-clinical hover:underline">
        ← index
      </Link>

      <div className="mt-5 border-b border-vault-edge pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-hazard">
          specimen file · class {s.className}
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-vault-bone">{s.designation}</h1>
        <p className="mt-2 font-mono text-sm text-vault-muted">{s.summary}</p>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-10 gap-y-4 border border-vault-edge bg-vault-panel/50 p-6 sm:grid-cols-4">
        <F label="Class" v={s.className} />
        <F label="Threat" v={"▮".repeat(s.threatLevel) + ` (${s.threatLevel}/5)`} />
        <F label="Status" v={s.status} />
        <F label="File ID" v={s.uuid} mono />
      </dl>

      {/* OCR chart */}
      <section className="mt-6 border border-vault-edge bg-vault-panel/50 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-vault-bone">Containment vitals</h2>
          <span className="font-mono text-[10px] uppercase tracking-wider text-vault-muted">scanned chart · OCR</span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-vault-muted">
          Core temperature &amp; field strength are only on the scanned chart. OCR it.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={chartPath(s.uuid)} alt="Containment vitals chart" width={540} height={360} className="mt-4 border border-vault-edge" />
      </section>

      {/* Deep dossier — API only */}
      <section className="mt-6 border border-dashed border-clinical/40 bg-clinical/5 p-6">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-clinical">
          deep containment dossier · vault-sealed
        </h2>
        <p className="mt-2 font-mono text-sm text-vault-bone">
          Containment protocol, cell type, intake &amp; incident history are{" "}
          <span className="text-hazard">not rendered here</span>. They exist only as
          deeply-nested JSON behind a fingerprint-screened endpoint:
        </p>
        <code className="mt-3 block break-all border border-vault-edge bg-vault px-3 py-2 font-mono text-xs text-clinical">
          GET /api/specimen/dossier/{s.uuid}
        </code>
        <p className="mt-2 font-mono text-[11px] text-vault-muted">
          Intercept it with curl_cffi (browser impersonation) — the UI will never show it.
          The vault is sealed behind a <span className="text-hazard">biometric vision scan</span>:
          clear the image grid below (a vision model — CLIP/SigLIP — solves it) to earn the unlock cookie.
        </p>
        <div className="mt-4">
          <VisionWall />
        </div>
      </section>

      <section className="mt-6 border border-dashed border-hazard/40 bg-hazard/5 p-6">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-hazard">your submission token</h2>
        {nonce ? (
          <code className="mt-3 block break-all border border-vault-edge bg-vault px-3 py-2 font-mono text-sm text-hazard">
            {nonce}
          </code>
        ) : (
          <p className="mt-2 font-mono text-sm text-vault-muted">
            Activate your team token on the <Link href="/specimen" className="text-clinical underline">index</Link> to reveal it.
          </p>
        )}
      </section>
    </div>
  );
}

function F({ label, v, mono }: { label: string; v: string; mono?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-wider text-vault-muted">{label}</dt>
      <dd className={`mt-1 text-vault-bone ${mono ? "break-all font-mono text-xs" : "font-mono text-sm"}`}>{v}</dd>
    </div>
  );
}
