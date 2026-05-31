"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Bet = { uuid: string; table: string; market: string; odds: number; tier: string; placedAt: string };

export default function Ledger() {
  const [bets, setBets] = useState<Bet[]>([]);
  const [error, setError] = useState<{ error: string; missing?: string[] } | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetch(`/api/casino/ledger?page=${page}`)
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) { setBets(d.items); setTotalPages(d.totalPages); setError(null); }
        else setError(d);
      })
      .catch(() => setError({ error: "network error" }));
  }, [page]);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="flex items-end justify-between border-b border-amber-500/20 pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-amber-500">live action</p>
          <h1 className="mt-2 font-serif text-3xl text-amber-100">VIP Betting Ledger</h1>
        </div>
        <Link href="/casino" className="font-mono text-[11px] text-amber-500 hover:underline">← the pit</Link>
      </div>

      {error ? (
        <div className="mt-6 border border-red-500/40 bg-red-500/5 p-6 font-mono text-sm text-amber-100">
          <p className="text-red-400">⛔ {error.error}</p>
          {error.missing && <p className="mt-2 text-[11px] text-amber-400">missing: {error.missing.join(" · ")}</p>}
          <Link href="/casino" className="mt-3 inline-block text-amber-300 underline">→ complete the pit-boss trust chain</Link>
        </div>
      ) : (
        <>
          <p className="mt-4 font-mono text-[11px] text-amber-600">
            Odds shift fast — scale to multi-worker to capture the spread. Player IDs &amp; payouts are in
            watermarked surveillance slips (OCR) on each entry.
          </p>
          <div className="mt-5 overflow-hidden border border-amber-500/20">
            <table className="w-full font-mono text-sm">
              <thead className="bg-amber-500/5 text-left text-[10px] uppercase tracking-wider text-amber-600">
                <tr><th className="px-4 py-3">table</th><th className="px-4 py-3">market</th><th className="px-4 py-3 text-right">odds</th><th className="px-4 py-3">tier</th><th className="px-4 py-3"></th></tr>
              </thead>
              <tbody className="divide-y divide-amber-500/10">
                {bets.map((b) => (
                  <tr key={b.uuid} className="hover:bg-amber-500/5">
                    <td className="px-4 py-3 text-amber-200">{b.table}</td>
                    <td className="px-4 py-3 text-amber-100">{b.market}</td>
                    <td className="px-4 py-3 text-right text-amber-300">{b.odds > 0 ? `+${b.odds}` : b.odds}</td>
                    <td className="px-4 py-3 text-amber-400">{b.tier}</td>
                    <td className="px-4 py-3 text-right"><Link href={`/casino/${b.uuid}`} className="text-amber-300 hover:underline">slip →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-amber-400">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="border border-amber-500/30 px-4 py-2 disabled:opacity-30">← prev</button>
            <span className="text-amber-600">{page} / {totalPages}</span>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="border border-amber-500/30 px-4 py-2 disabled:opacity-30">next →</button>
          </div>
        </>
      )}
    </div>
  );
}
