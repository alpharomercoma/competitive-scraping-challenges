import Link from "next/link";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grain scanlines relative flex min-h-screen flex-col bg-void text-bone">
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(120%_80%_at_50%_-10%,rgba(204,255,77,0.06),transparent_60%)]" />

      <header className="relative z-10 border-b border-edge/70 bg-void/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="group flex items-baseline gap-2">
            <span className="font-display text-xl font-bold tracking-tight text-bone">
              grey<span className="text-signal glow-signal">net</span>
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.3em] text-ash-dim sm:inline">
              {"// navigate the grey"}
            </span>
          </Link>
          <nav className="flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-ash sm:gap-2">
            <NavLink href="/learn">Learn</NavLink>
            <NavLink href="/megacorp">Targets</NavLink>
            <NavLink href="/leaderboard">Board</NavLink>
            <NavLink href="/rules">Brief</NavLink>
            <Link
              href="/register"
              className="ml-2 rounded-sm border border-signal/40 bg-signal/10 px-3 py-1.5 font-semibold text-signal transition hover:bg-signal hover:text-void"
            >
              ./register
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 border-t border-edge/70 px-6 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 font-mono text-[11px] text-ash-dim sm:flex-row">
          <span>greynet · authorized scraping education · all data synthetic</span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-signal" />
            origin: nominal
          </span>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-sm px-3 py-1.5 transition hover:bg-panel hover:text-signal"
    >
      {children}
    </Link>
  );
}
