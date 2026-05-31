"use client";

import { useCallback, useState } from "react";

type Tile = { idx: number; url: string };
type Round = { roundId: string; round: number; totalRounds: number; target: string; terminal: boolean; tiles: Tile[] };

export default function VisionWall() {
  const [round, setRound] = useState<Round | null>(null);
  const [token, setToken] = useState("");
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [status, setStatus] = useState<"idle" | "loading" | "scanning" | "ok" | "fail">("idle");
  const [msg, setMsg] = useState("");

  // All setState calls happen after the await, so this is safe to run in an effect.
  const load = useCallback(async () => {
    let r: Response;
    try {
      r = await fetch("/api/specimen/vision");
    } catch {
      setStatus("fail");
      setMsg("Network error.");
      return;
    }
    setSel(new Set());
    setMsg("");
    if (!r.ok) {
      setStatus("fail");
      setMsg((await r.json().catch(() => ({})))?.error ?? "Activate your team token first (on the index).");
      return;
    }
    const j = await r.json();
    setRound(j.round);
    setToken(j.token);
    setStatus("scanning");
  }, []);

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  function toggle(idx: number) {
    setSel((prev) => {
      const n = new Set(prev);
      if (n.has(idx)) n.delete(idx);
      else n.add(idx);
      return n;
    });
  }

  async function submit() {
    if (!round) return;
    setStatus("loading");
    try {
      const r = await fetch("/api/specimen/vision", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ roundToken: token, selected: [...sel] }),
      });
      const j = await r.json();
      if (!r.ok) {
        setStatus("fail");
        setMsg(j?.error ?? "Scan failed.");
        return;
      }
      if (j.cleared) {
        setStatus("ok");
        setMsg("Vision scan cleared — the dossier vault is unsealed for 20 minutes.");
        setRound(null);
        return;
      }
      setRound(j.round);
      setToken(j.token);
      setSel(new Set());
      setStatus("scanning");
      setMsg("");
    } catch {
      setStatus("fail");
      setMsg("Network error.");
    }
  }

  if (status === "ok") {
    return <p className="border border-clinical/40 bg-clinical/10 p-3 font-mono text-[11px] text-clinical">✓ {msg}</p>;
  }

  return (
    <div className="border border-vault-edge bg-vault/60 p-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-hazard">biometric vision scan</span>
        {round && (
          <span className="font-mono text-[10px] text-vault-muted">round {round.round}/{round.totalRounds}</span>
        )}
      </div>
      {round ? (
        <>
          <p className="mt-2 font-mono text-[12px] text-vault-bone">
            Select every tile containing: <span className="text-hazard">{round.target}</span>
            {round.terminal && <span className="text-vault-muted"> (none may match — select nothing if so)</span>}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-1.5" style={{ maxWidth: 300 }}>
            {round.tiles.map((t) => (
              <button
                key={t.idx}
                type="button"
                onClick={() => toggle(t.idx)}
                className={`relative aspect-square overflow-hidden border-2 ${sel.has(t.idx) ? "border-clinical" : "border-transparent"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.url} alt={`scan tile ${t.idx + 1}`} width={96} height={96} className="h-full w-full object-cover" />
                {sel.has(t.idx) && <span className="absolute right-0.5 top-0.5 bg-clinical px-1 font-mono text-[9px] text-vault">✓</span>}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button onClick={submit} disabled={status === "loading"} className="bg-clinical px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-vault hover:bg-clinical/80">
              {status === "loading" ? "verifying…" : "verify"}
            </button>
            <button onClick={reload} className="font-mono text-[11px] text-vault-muted hover:text-vault-bone">reload</button>
          </div>
        </>
      ) : (
        <div className="mt-2">
          <button onClick={reload} disabled={status === "loading"} className="bg-clinical px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-vault hover:bg-clinical/80 disabled:opacity-40">
            {status === "loading" ? "loading…" : "begin vision scan"}
          </button>
        </div>
      )}
      {msg && status === "fail" && <p className="mt-2 font-mono text-[11px] text-hazard">{msg}</p>}
    </div>
  );
}
