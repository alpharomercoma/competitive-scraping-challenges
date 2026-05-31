"use client";

import Link from "next/link";
import { useState } from "react";

export default function NullBazaarEntry() {
  const [token, setToken] = useState("");
  const [teamOk, setTeamOk] = useState(false);
  const [audio, setAudio] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [captcha, setCaptcha] = useState<"locked" | "ok" | "fail">("locked");

  async function activate() {
    const r = await fetch("/api/team/activate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: token.trim() }) });
    if (r.ok) {
      setTeamOk(true);
      const a = await (await fetch("/api/asic/captcha")).json();
      setAudio(a.audioUrl ?? null);
    }
  }
  async function clearCaptcha() {
    const r = await fetch("/api/asic/captcha", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transcript: transcript.trim() }) });
    setCaptcha(r.ok ? "ok" : "fail");
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-[11px] uppercase tracking-[0.3em] text-cyan-400">access // hostile</p>
      <h1 className="mt-3 text-4xl font-bold leading-tight text-fuchsia-100">
        The bazaar does not want to be read.
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-fuchsia-300/80">
        Stolen-compute auctions. To pull real settlement data you&apos;ll need almost
        everything: a burner-verified token, a proxy in a non-cooperating jurisdiction,
        a solved audio CAPTCHA, a believable browser fingerprint, a per-record arithmetic check,
        OCR&apos;d receipts. Hammer the origin and you
        get tarpitted. Good luck.
      </p>

      <ol className="mt-8 space-y-4 text-sm">
        <li className={`border-l-2 pl-4 ${teamOk ? "border-cyan-400" : "border-fuchsia-500/20"}`}>
          <p className="text-xs uppercase tracking-wider text-cyan-300">{teamOk ? "✓" : 1} · activate burner-verified token</p>
          <div className="mt-2 flex gap-2">
            <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="team token"
              className="w-56 border border-fuchsia-500/30 bg-black/40 px-2 py-1.5 text-[11px] text-fuchsia-100 outline-none focus:border-cyan-400" />
            <button onClick={activate} className="border border-cyan-400/50 bg-cyan-400/10 px-3 py-1.5 text-[11px] uppercase tracking-wider text-cyan-200 hover:bg-cyan-400 hover:text-black">activate</button>
          </div>
        </li>
        <li className={`border-l-2 pl-4 ${captcha === "ok" ? "border-cyan-400" : "border-fuchsia-500/20"}`}>
          <p className="text-xs uppercase tracking-wider text-cyan-300">{captcha === "ok" ? "✓" : 2} · clear the auction CAPTCHA (audio → STT)</p>
          {audio ? (
            <div className="mt-2">
              <audio controls src={audio} className="w-full max-w-sm" />
              <div className="mt-2 flex gap-2">
                <input value={transcript} onChange={(e) => setTranscript(e.target.value)} placeholder="transcribed passphrase"
                  className="w-64 border border-fuchsia-500/30 bg-black/40 px-2 py-1.5 text-[11px] text-fuchsia-100 outline-none focus:border-cyan-400" />
                <button onClick={clearCaptcha} disabled={transcript.trim().length < 3} className="border border-cyan-400/50 bg-cyan-400/10 px-3 py-1.5 text-[11px] uppercase tracking-wider text-cyan-200 hover:bg-cyan-400 hover:text-black disabled:opacity-30">clear</button>
              </div>
              {captcha === "fail" && <p className="mt-1 text-[11px] text-fuchsia-400">not enough words — stronger STT.</p>}
            </div>
          ) : <p className="mt-2 text-[11px] text-fuchsia-700">activate a token to receive your CAPTCHA.</p>}
        </li>
      </ol>

      <div className="mt-10 border-t border-fuchsia-500/20 pt-6">
        {teamOk && captcha === "ok" ? (
          <Link href="/blackmarket/lots" className="inline-block bg-cyan-400 px-6 py-3 text-xs uppercase tracking-[0.18em] text-black hover:bg-cyan-300">→ enter the lots</Link>
        ) : (
          <p className="text-[11px] text-fuchsia-700">Remaining gates (geo, fingerprint, per-record arithmetic, multi-PDF OCR) are enforced on the APIs — see the brief.</p>
        )}
      </div>
    </div>
  );
}
