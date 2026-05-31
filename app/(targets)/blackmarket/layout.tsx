import Link from "next/link";

export const metadata = { title: "//NULLBAZAAR — Compute Exchange" };

export default function BlackmarketLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col font-mono text-fuchsia-50" style={{ background: "linear-gradient(160deg,#0a0010,#05040c)" }}>
      <div className="pointer-events-none fixed inset-0 z-0 opacity-40" style={{ backgroundImage: "radial-gradient(50% 40% at 80% 0%, rgba(217,70,239,0.10), transparent 60%), radial-gradient(40% 40% at 10% 20%, rgba(70,245,208,0.08), transparent 60%)" }} />
      <header className="relative z-10 border-b border-fuchsia-500/20">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/blackmarket" className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-fuchsia-100">{"//"}NULL<span className="text-cyan-300">BAZAAR</span></span>
            <span className="hidden text-[10px] uppercase tracking-[0.3em] text-fuchsia-700 sm:inline">compute exchange</span>
          </Link>
          <nav className="flex items-center gap-5 text-[11px] uppercase tracking-wider text-fuchsia-500">
            <Link href="/blackmarket" className="hover:text-cyan-300">Enter</Link>
            <Link href="/blackmarket/lots" className="hover:text-cyan-300">Lots</Link>
            <Link href="/" className="text-fuchsia-800 hover:text-fuchsia-200">exit</Link>
          </nav>
        </div>
      </header>
      <main className="relative z-10 flex-1">{children}</main>
      <footer className="relative z-10 border-t border-fuchsia-500/20 px-6 py-6 text-[11px] text-fuchsia-800">
        no logs, no names, no refunds · synthetic data ·{" "}
        <Link href="/" className="text-cyan-400 hover:underline">← greynet</Link>
      </footer>
    </div>
  );
}
