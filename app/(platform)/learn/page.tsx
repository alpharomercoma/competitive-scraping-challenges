"use client";

import { useEffect, useState } from "react";
import { highlight } from "sugar-high";
import { SECTIONS, type Block } from "./content";

/** Renders inline `code` spans inside prose. */
function Prose({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <p className="font-grotesk text-[15px] leading-relaxed text-[#b3bbb1]">
      {parts.map((p, i) =>
        p.startsWith("`") && p.endsWith("`") ? (
          <code key={i} className="rounded-sm bg-panel px-1.5 py-0.5 font-mono text-[0.82em] text-signal">{p.slice(1, -1)}</code>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </p>
  );
}

function CodeBlock({ lang, label, code }: { lang: string; label?: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 overflow-hidden rounded-md border border-edge bg-[#0a0d0c]">
      <div className="flex items-center justify-between border-b border-edge/70 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-widest text-ash-dim">
          <span className="text-signal-dim">{lang}</span>{label ? ` · ${label}` : ""}
        </span>
        <button
          onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
          className="font-mono text-[10px] uppercase tracking-wider text-ash-dim transition hover:text-signal"
        >
          {copied ? "copied ✓" : "copy"}
        </button>
      </div>
      <pre className="overflow-auto px-4 py-3.5 font-mono text-[13.5px] leading-[1.65] text-bone/90">
        <code dangerouslySetInnerHTML={{ __html: highlight(code) }} />
      </pre>
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "text":
      return <div className="mt-3"><Prose text={block.text} /></div>;
    case "code":
      return <CodeBlock lang={block.lang} label={block.label} code={block.code} />;
    case "note":
      return (
        <div className="mt-3 flex gap-2 rounded-sm border border-amber/30 bg-amber/5 px-3 py-2">
          <span className="font-mono text-xs text-amber">›</span>
          <p className="font-grotesk text-[13.5px] leading-relaxed text-[#b3bbb1]">{block.text}</p>
        </div>
      );
    case "list": {
      const items = block.items.map((t, i) => (
        <li key={i} className="flex gap-2">
          <span className="select-none font-mono text-[11px] text-signal-dim">{block.ordered ? `${i + 1}.` : "·"}</span>
          <span className="flex-1"><Prose text={t} /></span>
        </li>
      ));
      return <ol className="mt-3 space-y-1.5">{items}</ol>;
    }
    case "beats":
      return (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-sm border border-signal/25 bg-signal/5 px-3 py-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-signal-dim">beats</span>
          {block.targets.map((t) => (
            <span key={t} className="rounded-sm border border-edge bg-carbon px-2 py-0.5 font-mono text-[11px] text-bone/80">{t}</span>
          ))}
        </div>
      );
  }
}

export default function LearnPage() {
  const [active, setActive] = useState(SECTIONS[0].id);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0 }
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <header className="border-b border-edge pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.35em] text-signal-dim">operator field manual</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Learn the <span className="text-signal glow-signal">techniques</span>
        </h1>
        <p className="mt-4 max-w-2xl font-grotesk text-[15px] leading-relaxed text-[#b3bbb1]">
          Every technique from the talk — description, working code, and a worked example — mapped to the
          target it defeats. Code is verified against current (2026) library APIs. Use it only against
          targets you&apos;re authorized to scrape.
        </p>
      </header>

      <div className="mt-8 lg:grid lg:grid-cols-[200px_1fr] lg:gap-10">
        {/* Sticky TOC */}
        <nav className="hidden lg:block">
          <ul className="sticky top-24 space-y-1 border-l border-edge">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className={`-ml-px block border-l-2 py-1.5 pl-4 font-mono text-[12px] transition ${
                    active === s.id ? "border-signal text-signal" : "border-transparent text-ash-dim hover:text-bone"
                  }`}
                >
                  <span className="text-ash-dim">{s.num}</span> {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Content */}
        <div className="min-w-0">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="mb-16 scroll-mt-24">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-3xl font-bold text-ash-dim">{s.num}</span>
                <h2 className="font-display text-2xl font-bold tracking-tight text-bone">{s.title}</h2>
              </div>
              <p className="mt-3 max-w-2xl font-grotesk text-[15px] leading-relaxed text-[#b3bbb1]">{s.lead}</p>
              {s.tools && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {s.tools.map((t) => (
                    <span key={t} className="rounded-sm border border-edge-bright px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ash">{t}</span>
                  ))}
                </div>
              )}

              {s.subs.map((sub) => (
                <div key={sub.title} className="mt-8">
                  <h3 className="font-mono text-sm font-semibold uppercase tracking-wide text-signal">{sub.title}</h3>
                  {sub.blocks.map((b, i) => <BlockView key={i} block={b} />)}
                </div>
              ))}
            </section>
          ))}

          <p className="border-t border-edge pt-6 font-mono text-[11px] text-ash-dim">
            All data is synthetic. greynet teaches these techniques for authorized scraping education only.
          </p>
        </div>
      </div>
    </div>
  );
}
