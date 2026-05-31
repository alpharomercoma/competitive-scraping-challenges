"use client";

import { useEffect, useState } from "react";

type Member = {
  uuid: string;
  codename: string;
  rank: string;
  faction: string;
  territory: string;
  status: string;
  joinedAt: string;
};

export default function InnerCircle() {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [variant, setVariant] = useState<number | null>(null);
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState<"locked" | "checking" | "unlocked" | "wrong" | "noteam">("locked");
  const [members, setMembers] = useState<Member[]>([]);
  const [hits, setHits] = useState<{ hits: number; needed: number } | null>(null);

  useEffect(() => {
    fetch("/api/syndicate/audio")
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d) => {
        setAudioUrl(d.audioUrl);
        setVariant(d.variant);
      })
      .catch(() => setStatus("noteam"));
  }, []);

  async function submit() {
    setStatus("checking");
    const r = await fetch("/api/syndicate/audio", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ transcript: transcript.trim() }),
    });
    const d = await r.json();
    setHits(d.hits != null ? { hits: d.hits, needed: d.needed } : null);
    if (d.unlocked) {
      const ic = await (await fetch("/api/syndicate/inner-circle")).json();
      setMembers(ic.members ?? []);
      setStatus("unlocked");
    } else {
      setStatus("wrong");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-blood-dim">
        secure comms · voice-locked
      </p>
      <h1 className="mt-3 font-elite text-4xl text-bone2">The Inner Circle</h1>
      <p className="mt-4 max-w-xl font-mono text-sm leading-relaxed text-noir-muted">
        The bosses don&apos;t write their names down. To reach them you intercept a
        comms channel and transcribe the passphrase. The audio is noisy on purpose —
        run it through speech-to-text (Whisper / Google STT).
      </p>

      {status === "noteam" ? (
        <div className="mt-8 border border-noir-edge bg-noir-panel/60 p-5 font-mono text-sm text-noir-muted">
          No team session. Pass the <a href="/syndicate" className="text-blood underline">seal</a> with your
          team token first, then return here.
        </div>
      ) : (
        <div className="mt-8 border border-noir-edge bg-noir-panel/50 p-6">
          <p className="font-mono text-[10px] uppercase tracking-widest text-noir-muted">
            intercept #{variant ?? "…"}
          </p>
          {audioUrl && (
            <audio controls src={audioUrl} className="mt-3 w-full">
              your browser cannot play this intercept
            </audio>
          )}
          <label className="mt-5 block font-mono text-[10px] uppercase tracking-widest text-noir-muted">
            transcribed passphrase
          </label>
          <div className="mt-1 flex gap-2">
            <input
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="e.g. tango lima echo foxtrot"
              className="w-full border border-noir-edge bg-noir px-3 py-2 font-mono text-sm text-bone2 outline-none focus:border-blood"
            />
            <button
              onClick={submit}
              disabled={status === "checking" || transcript.trim().length < 3}
              className="border border-blood bg-blood/10 px-4 py-2 font-mono text-xs uppercase tracking-wider text-blood transition hover:bg-blood hover:text-noir disabled:opacity-30"
            >
              {status === "checking" ? "…" : "unlock"}
            </button>
          </div>
          {status === "wrong" && (
            <p className="mt-2 font-mono text-xs text-blood">
              not enough words{hits ? ` (${hits.hits}/${hits.needed} recognized)` : ""} — use a
              stronger STT model (Whisper base/small+).
            </p>
          )}
        </div>
      )}

      {status === "unlocked" && (
        <div className="mt-8">
          <p className="font-elite text-2xl text-bone2">Inner circle revealed — {members.length} operators</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {members.map((m) => (
              <div key={m.uuid} className="border border-blood/30 bg-blood/5 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-elite text-lg text-bone2">{m.codename}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-blood">{m.rank}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-noir-muted">
                  {m.faction} · {m.territory} · {m.status} · joined {m.joinedAt}
                </p>
                <a
                  href={`/api/syndicate/dossier/${m.uuid}`}
                  target="_blank"
                  className="mt-2 inline-block font-mono text-[10px] uppercase tracking-wider text-blood-dim hover:text-blood"
                >
                  ⤓ sealed dossier (OCR) →
                </a>
              </div>
            ))}
          </div>
          <p className="mt-4 font-mono text-[11px] text-noir-muted/70">
            Their names &amp; bounties are still sealed in the dossier PDFs — OCR them,
            then include all operators in your submission.
          </p>
        </div>
      )}
    </div>
  );
}
