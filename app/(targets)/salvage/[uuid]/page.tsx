import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getWreck } from "@/lib/server/answer-keys/salvage";
import { sonarPath, toPublicWreck } from "@/lib/salvage";

export const dynamic = "force-dynamic";

export default async function WreckDetail({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const w = getWreck(uuid);
  if (!w) notFound();
  const pub = toPublicWreck(w);
  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("gn_team")?.value ?? null);
  if (team) { await recordFirstSeen("salvage", team.teamId); await recordHit("salvage", team.teamId); }
  const nonce = team ? scrapeNonce("salvage", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/salvage" className="text-[11px] uppercase tracking-wider text-teal-400 hover:underline">← registry</Link>
      <div className="mt-5 border-b border-teal-900/60 pb-5">
        <p className="text-[10px] uppercase tracking-[0.3em] text-teal-500">contact file · {pub.oceanRegion}</p>
        <h1 className="mt-2 text-3xl font-bold text-teal-100">{pub.hullName}</h1>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-10 gap-y-4 border border-teal-900/60 bg-black/20 p-6 sm:grid-cols-3 text-teal-100">
        <F label="Class" v={pub.vesselClass} />
        <F label="Sank" v={String(pub.sankYear)} />
        <F label="Depth" v={`${pub.depthM} m`} />
        <F label="Est. bullion" v={`$${pub.estBullionUsd.toLocaleString()}`} />
        <F label="Contact ID" v={pub.uuid} mono />
      </dl>

      <section className="mt-6 border border-teal-900/60 bg-black/20 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-teal-100">Sonar dive log</h2>
          <span className="text-[10px] uppercase tracking-wider text-teal-600">muddy scan · OCR</span>
        </div>
        <p className="mt-1 text-[11px] text-teal-600">Latitude &amp; longitude are buried in this low-contrast sonar image. OCR (RapidOCR/Tesseract) to lift them.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sonarPath(w.uuid)} alt="Sonar dive log" width={520} height={300} className="mt-4 border border-teal-900/60" />
      </section>

      <section className="mt-6 border border-dashed border-teal-700/50 bg-teal-500/5 p-6">
        <h2 className="text-[11px] uppercase tracking-[0.2em] text-teal-300">cargo manifest · hover-loaded</h2>
        <p className="mt-2 text-sm text-teal-100">The manifest (primary cargo + tonnage) is not in this HTML — it loads from{" "}
          <code className="bg-black/40 px-1 text-teal-300">/api/salvage/manifest/{w.uuid.slice(0, 8)}…</code> on hover. Call it directly.</p>
      </section>

      <section className="mt-6 border border-dashed border-teal-700/50 bg-teal-500/5 p-6">
        <h2 className="text-[11px] uppercase tracking-[0.2em] text-teal-300">your submission token</h2>
        {nonce ? <code className="mt-3 block break-all border border-teal-900 bg-black/40 px-3 py-2 text-sm text-teal-300">{nonce}</code>
          : <p className="mt-2 text-sm text-teal-100">Activate your team token on the <Link href="/salvage" className="text-teal-300 underline">registry</Link> to reveal it.</p>}
      </section>
    </div>
  );
}

function F({ label, v, mono }: { label: string; v: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-teal-600">{label}</dt>
      <dd className={`mt-1 ${mono ? "break-all text-xs" : "text-sm"}`}>{v}</dd>
    </div>
  );
}
