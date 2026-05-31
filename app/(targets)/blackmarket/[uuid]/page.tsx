import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getLot } from "@/lib/server/answer-keys/asic";
import { LOT_DOCUMENTS, docPath, challengePath } from "@/lib/asic";

export const dynamic = "force-dynamic";

export default async function LotDetail({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const lot = getLot(uuid);
  if (!lot) notFound();
  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("gn_team")?.value ?? null);
  if (team) { await recordFirstSeen("asic", team.teamId); await recordHit("asic", team.teamId); }
  const nonce = team ? scrapeNonce("asic", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/blackmarket/lots" className="text-[11px] uppercase tracking-wider text-cyan-400 hover:underline">← lots</Link>
      <div className="mt-5 border-b border-fuchsia-500/20 pb-5">
        <p className="text-[10px] uppercase tracking-[0.3em] text-cyan-400">sealed lot · {lot.category}</p>
        <h1 className="mt-2 text-3xl font-bold text-fuchsia-100">{lot.hardware}</h1>
        <p className="mt-1 text-[11px] text-fuchsia-500">lot {lot.uuid} · listed {lot.listedAt}</p>
      </div>

      <section className="mt-6 border border-cyan-500/40 bg-cyan-500/5 p-6">
        <h2 className="text-[11px] uppercase tracking-[0.2em] text-cyan-300">per-record challenge</h2>
        <p className="mt-2 text-sm text-fuchsia-100">Open the detail by solving this lot&apos;s arithmetic check (OCR it, add, pass <code>?a=</code>):</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={challengePath(lot.uuid)} alt="arithmetic challenge" width={260} height={96} className="mt-3 border border-fuchsia-500/20" />
        <code className="mt-3 block break-all border border-fuchsia-500/20 bg-black/40 px-3 py-2 text-xs text-cyan-300">GET /api/asic/lot/{lot.uuid}?a=&lt;answer&gt;</code>
        <p className="mt-2 text-[11px] text-fuchsia-600">Returns the sealed settlement (buyer id, clearing price) + the document list. Fingerprint-gated (curl_cffi).</p>
      </section>

      <section className="mt-6 border border-fuchsia-500/20 bg-black/30 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-fuchsia-100">Documents</h2>
          <span className="text-[10px] uppercase tracking-wider text-cyan-400">named PDFs · OCR</span>
        </div>
        <p className="mt-1 text-[11px] text-fuchsia-600">Each document carries different fields. Download &amp; OCR all three.</p>
        <ul className="mt-3 space-y-1.5">
          {LOT_DOCUMENTS.map((d) => (
            <li key={d.name} className="flex items-center justify-between border-b border-fuchsia-500/10 pb-1.5">
              <span className="text-sm text-fuchsia-100">{d.label}</span>
              <a href={docPath(lot.uuid, d.name)} target="_blank" className="font-mono text-[11px] text-cyan-300 hover:underline">⤓ {d.name}</a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 border border-dashed border-cyan-500/40 bg-cyan-500/5 p-6">
        <h2 className="text-[11px] uppercase tracking-[0.2em] text-cyan-300">your submission token</h2>
        {nonce ? <code className="mt-3 block break-all border border-fuchsia-500/20 bg-black/40 px-3 py-2 text-sm text-cyan-300">{nonce}</code>
          : <p className="mt-2 text-sm text-fuchsia-100">Activate your team token (Enter) to reveal your submission token.</p>}
      </section>
    </div>
  );
}
