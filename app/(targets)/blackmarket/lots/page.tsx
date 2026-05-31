"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";

type Lot = { uuid: string; hardware: string; category: string; maskedBid: string; listedAt: string };

// Static honeypot rows (no real uuid) interleaved into the DOM. A Playwright/
// BeautifulSoup scrape of `tbody tr` ingests them; the clean path is the JSON
// API behind this table. Hidden from humans via the .idx-decoy CSS rule.
const DECOY_ROWS = [
  { uuid: "decoy-7af3c1e0", hardware: "Cobalt ASIC S19k", category: "miner", maskedBid: "$•••,400", at: 1 },
  { uuid: "decoy-22b9d8f5", hardware: "Halong DragonMint", category: "miner", maskedBid: "$••,950", at: 3 },
  { uuid: "decoy-9e1004ab", hardware: "FPGA Cluster X", category: "fpga", maskedBid: "$•,••0", at: 5 },
];

/** Wedge a hidden junk fragment mid-string: visible/innerText is clean, raw
 *  textContent is broken. Strip .tok-x (or use the API) to recover the value. */
function obf(value: string) {
  const cut = Math.max(1, Math.floor(value.length / 2));
  return (
    <>
      {value.slice(0, cut)}
      <span className="tok-x" aria-hidden="true">{(value.length * 7 % 90 + 10).toString(36).toUpperCase()}</span>
      {value.slice(cut)}
    </>
  );
}
type Doc = { name: string; label: string; url: string };
type Detail = { settlement: { buyerId: string; clearingPriceUsd: number; escrowRef: string }; documents: Doc[] };

export default function Lots() {
  const [lots, setLots] = useState<Lot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Lot | null>(null);

  useEffect(() => {
    fetch("/api/asic/lots?page=1")
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) setLots(d.items);
        else setError(d.error);
      })
      .catch(() => setError("network error"));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="flex items-end justify-between border-b border-fuchsia-500/20 pb-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-cyan-400">live auction · obfuscated</p>
          <h1 className="mt-2 text-3xl font-bold text-fuchsia-100">Sealed Lots</h1>
        </div>
        <Link href="/blackmarket" className="text-[11px] text-cyan-400 hover:underline">← entry</Link>
      </div>

      {error ? (
        <div className="mt-6 border border-fuchsia-500/40 bg-fuchsia-500/5 p-6 text-sm">
          <p className="text-fuchsia-300">⛔ {error}</p>
          <Link href="/blackmarket" className="mt-2 inline-block text-cyan-300 underline">→ clear the entry gates</Link>
        </div>
      ) : (
        <>
          <p className="mt-4 text-[11px] text-fuchsia-600">
            Table shows masked summaries only. Open <span className="text-cyan-200">Detail</span> (loads via a delayed
            popup, gated by a per-record arithmetic check) for the sealed settlement + the named PDF documents.
          </p>
          <div className="mt-5 overflow-hidden border border-fuchsia-500/20">
            <table className="w-full text-sm">
              <thead className="bg-fuchsia-500/5 text-left text-[10px] uppercase tracking-wider text-fuchsia-500">
                <tr><th className="px-4 py-3">lot</th><th className="px-4 py-3">hardware</th><th className="px-4 py-3">cat</th><th className="px-4 py-3 text-right">bid</th><th className="px-4 py-3"></th></tr>
              </thead>
              <tbody className="divide-y divide-fuchsia-500/10">
                {lots.map((l, idx) => (
                  <Fragment key={l.uuid}>
                    <tr className="hover:bg-fuchsia-500/5">
                      <td className="px-4 py-3 font-mono text-[11px] text-fuchsia-600">{l.uuid.slice(0, 8)}</td>
                      <td className="px-4 py-3 text-fuchsia-100">{obf(l.hardware)}</td>
                      <td className="px-4 py-3 text-cyan-400">{l.category}</td>
                      <td className="px-4 py-3 text-right font-mono text-fuchsia-300">{l.maskedBid}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setOpen(l)} className="border border-cyan-400/40 px-2 py-1 text-[11px] uppercase tracking-wider text-cyan-200 hover:bg-cyan-400 hover:text-black">Detail</button>
                      </td>
                    </tr>
                    {DECOY_ROWS.filter((d) => d.at === idx).map((d) => (
                      <tr key={d.uuid} className="idx-decoy" aria-hidden="true">
                        <td className="px-4 py-3 font-mono text-[11px] text-fuchsia-600">{d.uuid.slice(0, 8)}</td>
                        <td className="px-4 py-3 text-fuchsia-100">{d.hardware}</td>
                        <td className="px-4 py-3 text-cyan-400">{d.category}</td>
                        <td className="px-4 py-3 text-right font-mono text-fuchsia-300">{d.maskedBid}</td>
                        <td className="px-4 py-3 text-right"><span className="text-fuchsia-700">—</span></td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {open && <DetailModal lot={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function DetailModal({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const [answer, setAnswer] = useState("");
  const [state, setState] = useState<"gate" | "loading" | "open" | "wrong">("gate");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [showDocs, setShowDocs] = useState(false);

  async function unlock() {
    setState("loading");
    const r = await fetch(`/api/asic/lot/${lot.uuid}?a=${encodeURIComponent(answer.trim())}`);
    if (!r.ok) { setState("wrong"); return; }
    const d = await r.json();
    // Sealed payload: base64( xor(json, lot uuid) ). Reverse it.
    const raw = atob(d.enc);
    const key = lot.uuid;
    let json = "";
    for (let i = 0; i < raw.length; i++) json += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    setDetail(JSON.parse(json));
    setState("open");
  }

  return (
    <>
      {state === "loading" && <FullScreenLoader label="Decrypting sealed settlement" />}
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-lg border border-cyan-500/30 bg-[#0b0512] p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.3em] text-cyan-400">lot detail</p>
            <h2 className="mt-1 text-lg font-bold text-fuchsia-100">{lot.hardware}</h2>
            <p className="text-[11px] text-fuchsia-600">{lot.uuid}</p>
          </div>
          <button onClick={onClose} className="text-fuchsia-500 hover:text-fuchsia-200">✕</button>
        </div>

        {(state === "gate" || state === "wrong") && (
          <div className="mt-5">
            <p className="text-[11px] text-fuchsia-400">Solve this record&apos;s challenge to open the detail:</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/asic/challenge/${lot.uuid}`} alt="arithmetic challenge" width={260} height={96} className="mt-2 border border-fuchsia-500/20" />
            <div className="mt-3 flex gap-2">
              <input value={answer} onChange={(e) => setAnswer(e.target.value)} inputMode="numeric" placeholder="answer"
                className="w-28 border border-fuchsia-500/30 bg-black/40 px-2 py-1.5 font-mono text-sm text-fuchsia-100 outline-none focus:border-cyan-400" />
              <button onClick={unlock} disabled={!answer.trim()} className="border border-cyan-400/50 bg-cyan-400/10 px-4 py-1.5 text-[11px] uppercase tracking-wider text-cyan-200 hover:bg-cyan-400 hover:text-black disabled:opacity-30">open detail</button>
            </div>
            {state === "wrong" && <p className="mt-2 text-[11px] text-fuchsia-400">wrong answer / gated — OCR the image and add.</p>}
          </div>
        )}

        {state === "open" && detail && (
          <div className="mt-5 space-y-4">
            <dl className="grid grid-cols-2 gap-3 border border-fuchsia-500/20 bg-black/30 p-4 text-sm">
              <Field label="buyer id" v={detail.settlement.buyerId} />
              <Field label="clearing price" v={`$${detail.settlement.clearingPriceUsd.toLocaleString()}`} />
              <Field label="escrow ref" v={detail.settlement.escrowRef} />
            </dl>
            <button onClick={() => setShowDocs((s) => !s)} className="border border-cyan-400/40 px-3 py-1.5 text-[11px] uppercase tracking-wider text-cyan-200 hover:bg-cyan-400 hover:text-black">
              {showDocs ? "▾ documents" : "▸ documents"}
            </button>
            {showDocs && (
              <ul className="space-y-1 border border-fuchsia-500/20 bg-black/30 p-4 text-sm">
                {detail.documents.map((d) => (
                  <li key={d.name} className="flex items-center justify-between">
                    <span className="text-fuchsia-100">{d.label}</span>
                    <a href={d.url} target="_blank" className="font-mono text-[11px] text-cyan-300 hover:underline">⤓ {d.name}</a>
                  </li>
                ))}
                <li className="pt-1 text-[10px] text-fuchsia-600">Each PDF carries different fields — OCR all three.</li>
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
    </>
  );
}

/** Whole-screen takeover during a slow operation — visceral proof that real
 *  sites are clunky. Negligible for a one-off; brutal across a million records. */
export function FullScreenLoader({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-[#05040c]/95 backdrop-blur-sm">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-fuchsia-500/20 border-t-cyan-400" style={{ animationDuration: "0.8s" }} />
        <div className="absolute inset-2 animate-spin rounded-full border-2 border-cyan-400/10 border-b-fuchsia-400" style={{ animationDuration: "1.4s", animationDirection: "reverse" }} />
      </div>
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-cyan-300">{label}<span className="animate-pulse">…</span></p>
      <div className="h-px w-48 overflow-hidden bg-fuchsia-500/20">
        <div className="h-full w-1/3 animate-[scan-sweep_1.1s_ease-in-out_infinite] bg-cyan-400/70" />
      </div>
      <p className="font-mono text-[10px] text-fuchsia-700">the origin is slow — this is why you scale</p>
    </div>
  );
}

function Field({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-fuchsia-600">{label}</dt>
      <dd className="mt-0.5 font-mono text-[12px] text-cyan-200 break-all">{v}</dd>
    </div>
  );
}
