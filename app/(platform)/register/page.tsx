"use client";

import { useState } from "react";

type RegResult = { teamId: string; teamName: string; token: string };

function downloadToken(r: RegResult) {
  const body = `greynet team credential\nteam: ${r.teamName}\nteamId: ${r.teamId}\ntoken: ${r.token}\n\nUse: Authorization: Bearer <token>\n`;
  const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `greynet-token-${r.teamName.replace(/[^a-z0-9]+/gi, "_")}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ teamName: name.trim() }),
      });
      const d = await r.json();
      if (!r.ok) setError(d.error ?? "Registration failed.");
      else setResult(d);
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-20">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-signal-dim">step 00 · identity</p>
      <h1 className="rise mt-3 font-display text-4xl font-bold tracking-tight">Provision a team token</h1>
      <p className="mt-4 font-grotesk text-[15px] leading-relaxed text-ash">
        Pick a team handle and get your API token. Send it as{" "}
        <code className="rounded-sm bg-panel px-1.5 py-0.5 font-mono text-xs text-signal">Authorization: Bearer &lt;token&gt;</code>{" "}
        to the targets and the submit endpoint. Shown once — store it. (Site 01 has its own
        account/login wall — that&apos;s part of the challenge.)
      </p>

      {!result ? (
        <form onSubmit={submit} className="mt-10">
          <label className="block font-mono text-xs uppercase tracking-widest text-ash-dim">team handle</label>
          <div className="mt-2 flex overflow-hidden rounded-sm border border-edge-bright bg-carbon focus-within:border-signal">
            <span className="flex items-center pl-3 font-mono text-signal-dim">$</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="the_info_brokers" maxLength={48}
              className="w-full bg-transparent px-3 py-3 font-mono text-bone outline-none placeholder:text-ash-dim" />
          </div>
          {error && <p className="mt-3 font-mono text-sm text-danger">! {error}</p>}
          <button type="submit" disabled={busy || name.trim().length < 2}
            className="mt-5 rounded-sm bg-signal px-5 py-2.5 font-mono text-sm font-semibold text-void transition hover:brightness-110 disabled:opacity-30">
            {busy ? "provisioning…" : "generate token →"}
          </button>
        </form>
      ) : (
        <div className="rise mt-10 space-y-5">
          <div className="rounded-md border border-signal/30 bg-carbon p-6 box-glow">
            <p className="font-mono text-xs uppercase tracking-widest text-ash-dim">team registered</p>
            <p className="mt-1 font-display text-2xl font-bold text-signal glow-signal">{result.teamName}</p>
            <p className="mt-1 font-mono text-[11px] text-ash">id · {result.teamId}</p>
            <p className="mt-5 font-mono text-xs uppercase tracking-widest text-ash-dim">bearer token — save now</p>
            <code className="mt-2 block max-h-32 overflow-auto break-all rounded-sm border border-edge bg-void p-3 font-mono text-xs text-signal">{result.token}</code>
            <div className="mt-3 flex gap-2">
              <button onClick={() => { navigator.clipboard.writeText(result.token); setCopied(true); }}
                className="rounded-sm border border-edge-bright px-3 py-1.5 font-mono text-xs text-bone transition hover:border-signal hover:text-signal">
                {copied ? "copied ✓" : "copy token"}
              </button>
              <button onClick={() => downloadToken(result)}
                className="rounded-sm border border-edge-bright px-3 py-1.5 font-mono text-xs text-bone transition hover:border-signal hover:text-signal">
                ⤓ download .txt
              </button>
            </div>
          </div>
          <a href="/megacorp" className="inline-flex items-center gap-2 font-mono text-sm text-signal hover:underline">→ proceed to target 01 · OmniCorp</a>
        </div>
      )}
    </div>
  );
}
