import Link from "next/link";
import { cookies } from "next/headers";
import { teamFromToken } from "@/lib/server/teams";
import { getWreckPage } from "@/lib/server/answer-keys/salvage";
import { TeamActivate, HoverRow } from "./Parts";

export const dynamic = "force-dynamic";

export default async function SalvageRegistry({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: pageParam } = await searchParams;
  const page = Number(pageParam ?? "1") || 1;
  const data = getWreckPage(page);
  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("gn_team")?.value ?? null);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-teal-900/60 pb-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-teal-500">salvage archive · {data.total} contacts</p>
          <h1 className="mt-2 text-3xl font-bold text-teal-100">Shipwreck Registry</h1>
          <p className="mt-1 text-[11px] text-teal-600">page {data.page}/{data.totalPages} · server is throttled (sonar firewall) — pace your requests</p>
        </div>
        <TeamActivate active={Boolean(team)} />
      </div>

      <div className="mt-5 border border-teal-800/50 bg-teal-500/5 px-4 py-3 text-[11px] text-teal-300">
        ⚑ Coordinates are buried in muddy <span className="text-teal-100">sonar logs (OCR)</span>. Cargo manifests
        load only on <span className="text-teal-100">hover</span> (a hidden AJAX endpoint). The archive runs on a
        slow, throttled origin — use backoff and concurrency, don&apos;t hammer it.
      </div>

      <div className="mt-6 border border-teal-900/60 bg-black/20">
        {data.items.map((w) => (
          <HoverRow key={w.uuid} uuid={w.uuid} hull={w.hullName} vesselClass={w.vesselClass} ocean={w.oceanRegion} sankYear={w.sankYear} depthM={w.depthM} />
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between text-[11px] uppercase tracking-wider">
        {data.page > 1 ? <Link href={`/salvage?page=${data.page - 1}`} className="border border-teal-900 px-4 py-2 text-teal-200 hover:border-teal-400">← prev</Link> : <span className="border border-teal-950 px-4 py-2 text-teal-900">← prev</span>}
        <span className="text-teal-600">{data.page} / {data.totalPages}</span>
        {data.page < data.totalPages ? <Link href={`/salvage?page=${data.page + 1}`} className="border border-teal-900 px-4 py-2 text-teal-200 hover:border-teal-400">next →</Link> : <span className="border border-teal-950 px-4 py-2 text-teal-900">next →</span>}
      </div>

      <p className="mt-8 text-[11px] text-teal-700">
        Registry JSON: <code className="text-teal-400">/api/salvage/registry?page=</code> · manifest (XHR only): <code className="text-teal-400">/api/salvage/manifest/&lt;uuid&gt;</code>
      </p>
    </div>
  );
}
