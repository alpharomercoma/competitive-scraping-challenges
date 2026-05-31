import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getBet } from "@/lib/server/answer-keys/casino";
import { slipPath, toPublicBet } from "@/lib/casino";

export const dynamic = "force-dynamic";

export default async function SlipDetail({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const bet = getBet(uuid);
  if (!bet) notFound();
  const pub = toPublicBet(bet);
  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("gn_team")?.value ?? null);
  if (team) { await recordFirstSeen("casino", team.teamId); await recordHit("casino", team.teamId); }
  const nonce = team ? scrapeNonce("casino", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/casino/ledger" className="font-mono text-[11px] uppercase tracking-wider text-amber-500 hover:underline">← ledger</Link>
      <div className="mt-5 border-b border-amber-500/20 pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-amber-500">comp slip · {pub.tier}</p>
        <h1 className="mt-2 font-serif text-3xl text-amber-100">{pub.market}</h1>
        <p className="mt-1 font-mono text-[11px] text-amber-500">{pub.table} · odds {pub.odds > 0 ? `+${pub.odds}` : pub.odds} · {pub.placedAt}</p>
      </div>

      <section className="mt-6 border border-amber-500/20 bg-black/30 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-lg text-amber-100">Surveillance snapshot</h2>
          <span className="font-mono text-[10px] uppercase tracking-wider text-amber-600">watermarked · OCR</span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-amber-600">Player ID &amp; payout are only on this watermarked snapshot. OCR through the watermark.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={slipPath(bet.uuid)} alt="Comp slip surveillance snapshot" width={480} height={270} className="mt-4 border border-amber-500/20" />
      </section>

      <section className="mt-6 border border-dashed border-amber-500/40 bg-amber-500/5 p-6">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300">your submission token</h2>
        {nonce ? <code className="mt-3 block break-all border border-amber-500/20 bg-black/40 px-3 py-2 font-mono text-sm text-amber-300">{nonce}</code>
          : <p className="mt-2 font-mono text-sm text-amber-100">Activate your team token (in The Pit) to reveal it.</p>}
      </section>
    </div>
  );
}
