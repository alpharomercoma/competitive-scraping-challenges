import Link from "next/link";

export const metadata = {
  title: "OmniCorp® Talent — Build the Inevitable Future",
};

export default function MegacorpLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="paper-grain relative flex min-h-screen flex-col bg-paper font-grotesk text-omni-ink">
      {/* classification strip */}
      <div className="relative z-10 bg-omni-ink text-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-1.5 font-mono text-[10px] uppercase tracking-[0.25em]">
          <span>OmniCorp Global Holdings · Internal Talent Network</span>
          <span className="hidden text-omni-teal-dim sm:inline">
            Classification: Unlisted
          </span>
        </div>
      </div>

      <header className="relative z-10 border-b border-rule bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/megacorp" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-omni-ink font-serif text-lg font-semibold text-paper">
              O
            </span>
            <span className="font-serif text-2xl font-semibold tracking-tight">
              OmniCorp<span className="align-super text-xs text-omni-teal">®</span>
            </span>
          </Link>
          <nav className="flex items-center gap-7 font-mono text-[11px] uppercase tracking-[0.18em] text-omni-muted">
            <span className="hidden cursor-default sm:inline">Investors</span>
            <span className="hidden cursor-default sm:inline">Newsroom</span>
            <Link href="/megacorp/careers" className="border-b-2 border-omni-teal pb-0.5 text-omni-ink">
              Careers
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 mt-16 border-t border-rule bg-paper-2/60">
        <div className="mx-auto max-w-6xl px-6 py-8 font-mono text-[11px] leading-relaxed text-omni-muted">
          © OmniCorp Global Holdings. An equal-opportunity optimizer. Personnel data
          is synthetic and provided for authorized assessment only.
          <br />
          <Link href="/" className="text-omni-teal underline-offset-2 hover:underline">
            ← exit to greynet
          </Link>
        </div>
      </footer>
    </div>
  );
}
