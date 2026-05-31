"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";

type Verdict = { human: boolean; score: number; signals: string[]; metrics: Record<string, number> };

export default function SyndicateGate() {
  const samples = useRef<{ x: number; y: number; t: number }[]>([]);
  const [count, setCount] = useState(0);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "cleared" | "denied">("idle");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const start = useRef<number>(0);

  const onMove = useCallback((e: React.MouseEvent) => {
    if (start.current === 0) start.current = performance.now();
    samples.current.push({ x: e.clientX, y: e.clientY, t: Math.round(performance.now() - start.current) });
    if (samples.current.length % 4 === 0) setCount(samples.current.length);
  }, []);

  async function requestClearance() {
    setStatus("checking");
    const r = await fetch("/api/syndicate/clearance", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ samples: samples.current.slice(-400), token: token.trim() || undefined }),
    });
    const d = await r.json();
    setVerdict(d.verdict);
    setStatus(d.cleared ? "cleared" : "denied");
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-blood-dim">
        access control · behavioral
      </p>
      <h1 className="mt-3 font-elite text-4xl leading-tight text-bone2">
        Prove you&apos;re not a machine.
      </h1>
      <p className="mt-4 max-w-xl font-mono text-sm leading-relaxed text-noir-muted">
        The registry is watched. Move your cursor the way a person does — wander,
        hesitate, curve. Linear or instant motion gets you flagged and turned away.
        Earn clearance, then bring your token to read the files.
      </p>

      {/* tracking pad */}
      <div
        onMouseMove={onMove}
        className="mt-8 flex h-56 items-center justify-center rounded-md border border-dashed border-noir-edge bg-noir-panel/60 transition hover:border-blood/40"
      >
        <div className="text-center">
          <p className="font-elite text-2xl text-blood">⟁ AUTHENTICATION SEAL ⟁</p>
          <p className="mt-2 font-mono text-xs text-noir-muted">
            move your cursor across this area · {count} samples captured
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-widest text-noir-muted">
            team token (optional — to record your score)
          </label>
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="eyJhbGciOi…"
            className="mt-1 w-full border border-noir-edge bg-noir-panel px-3 py-2 font-mono text-xs text-bone2 outline-none focus:border-blood"
          />
        </div>
        <button
          onClick={requestClearance}
          disabled={count < 15 || status === "checking"}
          className="border border-blood bg-blood/10 px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-blood transition hover:bg-blood hover:text-noir disabled:opacity-30"
        >
          {status === "checking" ? "verifying…" : "request clearance"}
        </button>
      </div>

      {status === "cleared" && (
        <div className="mt-6 border border-blood/40 bg-blood/5 p-5">
          <p className="font-elite text-lg text-bone2">Clearance granted.</p>
          <p className="mt-1 font-mono text-xs text-noir-muted">
            score {verdict?.score?.toFixed(2)} · {verdict?.signals?.join(" · ")}
          </p>
          <Link
            href="/syndicate/registry"
            className="mt-3 inline-block font-mono text-sm text-blood hover:underline"
          >
            → enter the registry
          </Link>
        </div>
      )}
      {status === "denied" && (
        <div className="mt-6 border border-noir-edge bg-noir-panel/60 p-5">
          <p className="font-elite text-lg text-blood">Flagged as automated.</p>
          <p className="mt-1 font-mono text-xs text-noir-muted">
            {verdict?.signals?.join(" · ")} — add humanized wander + variable timing.
          </p>
        </div>
      )}
    </div>
  );
}
