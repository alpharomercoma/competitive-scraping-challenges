import Link from "next/link";

export const metadata = { title: "Business Entity Search — Office of the Secretary of State" };

export default function StatehouseLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#eef2f6] text-[#15212e]">
      <div className="h-1.5 bg-[#b8902f]" />
      <header className="border-b border-[#cfd9e2] bg-[#0b3d62] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/statehouse" className="flex items-center gap-3">
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full border border-white/40 font-serif text-sm">§</span>
            <span className="leading-tight">
              <span className="block font-semibold tracking-tight">Office of the Secretary of State</span>
              <span className="block text-[11px] uppercase tracking-[0.22em] text-white/70">Business Services Division</span>
            </span>
          </Link>
          <nav className="flex items-center gap-5 font-sans text-[12px] text-white/80">
            <Link href="/statehouse" className="hover:text-white">Entity Search</Link>
            <Link href="/" className="text-white/50 hover:text-white">exit</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[#cfd9e2] bg-white px-6 py-6">
        <div className="mx-auto max-w-5xl text-[11px] text-[#5a6b7b]">
          This is a simulated public records portal. All entities and contact details are synthetic. ·{" "}
          <Link href="/" className="text-[#0b3d62] hover:underline">← greynet</Link>
        </div>
      </footer>
    </div>
  );
}
