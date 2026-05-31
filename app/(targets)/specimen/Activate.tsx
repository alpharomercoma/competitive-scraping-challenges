"use client";

import { useState } from "react";

export default function Activate({ active }: { active: boolean }) {
  const [token, setToken] = useState("");
  const [state, setState] = useState<"idle" | "ok" | "err">(active ? "ok" : "idle");
  const [name, setName] = useState<string | null>(null);

  async function go() {
    const r = await fetch("/api/specimen/enter", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
    });
    const d = await r.json();
    if (r.ok) {
      setState("ok");
      setName(d.teamName);
    } else setState("err");
  }

  if (state === "ok") {
    return (
      <span className="border border-clinical/40 bg-clinical/5 px-3 py-1.5 font-mono text-[11px] text-clinical">
        clearance active{name ? ` · ${name}` : ""}
      </span>
    );
  }

  return (
    <div className="flex gap-2">
      <input
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder="team token"
        className="w-44 border border-vault-edge bg-vault-panel px-2 py-1.5 font-mono text-[11px] text-vault-bone outline-none focus:border-clinical"
      />
      <button
        onClick={go}
        disabled={token.trim().length < 10}
        className="border border-clinical/50 bg-clinical/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-clinical transition hover:bg-clinical hover:text-vault disabled:opacity-30"
      >
        activate
      </button>
      {state === "err" && <span className="self-center font-mono text-[11px] text-hazard">invalid</span>}
    </div>
  );
}
