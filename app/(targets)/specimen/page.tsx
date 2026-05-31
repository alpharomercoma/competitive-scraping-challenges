import { Fragment } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { teamFromToken } from "@/lib/server/teams";
import { getSpecimenPage } from "@/lib/server/answer-keys/specimen";
import Activate from "./Activate";

export const dynamic = "force-dynamic";

const THREAT_COLOR = ["", "text-clinical", "text-clinical", "text-hazard", "text-hazard", "text-red-400"];

const DECOY_CLASSES = ["Dormant", "Volatile", "Apex", "Anomalous", "Singular"];
const DECOY_STATUS = ["Contained", "Breached", "Pending", "Lost", "Neutralized"];

/** Deterministic per-page honeypot rows. Fake uuids never match the ground
 *  truth, so a scraper that ingests them simply submits junk the scorer drops —
 *  but they pollute a naive `tbody tr` extraction. Hidden via CSS (.idx-decoy). */
function makeDecoys(page: number) {
  const rows = [];
  for (let i = 0; i < 3; i++) {
    const seed = page * 31 + i * 7;
    rows.push({
      uuid: `decoy-${(seed * 2654435761 >>> 0).toString(16)}`,
      designation: `SP-${9000 + ((seed * 13) % 900)}`,
      className: DECOY_CLASSES[seed % DECOY_CLASSES.length],
      threatLevel: 1 + (seed % 5),
      status: DECOY_STATUS[(seed >> 1) % DECOY_STATUS.length],
      at: 2 + ((seed * 5) % 11), // insert after this real-row index
    });
  }
  return rows;
}

/** Split a value with a hidden junk fragment wedged in the middle. Visible text
 *  (and innerText) reads clean; raw textContent / BeautifulSoup reads it broken,
 *  so a naive `SP-\d+` regex over the raw HTML mis-captures. Strip .tok-x to fix. */
function obfuscate(value: string) {
  const cut = Math.max(1, Math.floor(value.length / 2));
  const junk = (value.charCodeAt(0) * 7 % 26 + 10).toString(36) + (value.length * 3 % 26 + 10).toString(36);
  return (
    <>
      {value.slice(0, cut)}
      <span className="tok-x" aria-hidden="true">{junk.toUpperCase()}</span>
      {value.slice(cut)}
    </>
  );
}

export default async function SpecimenIndex({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Number(pageParam ?? "1") || 1;
  const data = getSpecimenPage(page);

  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("spec_team")?.value ?? null);
  const decoys = makeDecoys(page);

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-vault-edge pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-hazard">
            directorate · containment index
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-vault-bone">
            Anomalous Specimens
          </h1>
          <p className="mt-1 font-mono text-[11px] text-vault-muted">
            {data.total} on file · page {data.page}/{data.totalPages} · deep dossiers vault-sealed
          </p>
        </div>
        <Activate active={Boolean(team)} />
      </div>

      <div className="mt-5 border border-hazard/30 bg-hazard/5 px-4 py-3 font-mono text-[11px] text-hazard/90">
        ⚠ Automated access to the API is fingerprint-screened. The summary index below
        is public; full <span className="text-clinical">containment dossiers</span> live
        only at <code>/api/specimen/dossier/&lt;uuid&gt;</code> and require a credible
        browser fingerprint (curl_cffi impersonation). Vitals are in scanned charts (OCR).
      </div>

      <div className="mt-6 overflow-hidden border border-vault-edge">
        <table className="w-full font-mono text-sm">
          <thead className="bg-vault-panel text-left text-[10px] uppercase tracking-wider text-vault-muted">
            <tr>
              <th className="px-4 py-3">designation</th>
              <th className="px-4 py-3">class</th>
              <th className="px-4 py-3 text-center">threat</th>
              <th className="px-4 py-3">status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-vault-edge/70">
            {data.items.map((s, idx) => (
              <Fragment key={s.uuid}>
                <tr className="transition hover:bg-vault-panel/60">
                  <td className="px-4 py-3 font-semibold text-vault-bone">{obfuscate(s.designation)}</td>
                  <td className="px-4 py-3 text-vault-muted">{s.className}</td>
                  <td className={`px-4 py-3 text-center font-bold ${THREAT_COLOR[s.threatLevel] ?? ""}`}>
                    {"▮".repeat(s.threatLevel)}
                  </td>
                  <td className="px-4 py-3 text-vault-muted">{s.status}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/specimen/${s.uuid}`} className="text-clinical hover:underline">
                      open →
                    </Link>
                  </td>
                </tr>
                {/* Hidden honeypot rows — fake uuids, dropped by the scorer. */}
                {decoys.filter((d) => d.at === idx).map((d) => (
                  <tr key={d.uuid} className="idx-decoy" aria-hidden="true">
                    <td className="px-4 py-3 font-semibold text-vault-bone">{d.designation}</td>
                    <td className="px-4 py-3 text-vault-muted">{d.className}</td>
                    <td className="px-4 py-3 text-center font-bold">{"▮".repeat(d.threatLevel)}</td>
                    <td className="px-4 py-3 text-vault-muted">{d.status}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/specimen/${d.uuid}`} className="text-clinical hover:underline">open →</Link>
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
        <PageLink disabled={data.page <= 1} href={`/specimen?page=${data.page - 1}`} label="← prev" />
        <span className="text-vault-muted">{data.page} / {data.totalPages}</span>
        <PageLink disabled={data.page >= data.totalPages} href={`/specimen?page=${data.page + 1}`} label="next →" />
      </div>
    </div>
  );
}

function PageLink({ disabled, href, label }: { disabled: boolean; href: string; label: string }) {
  if (disabled) return <span className="border border-vault-edge px-4 py-2 text-vault-edge">{label}</span>;
  return (
    <Link href={href} className="border border-vault-edge px-4 py-2 text-vault-bone transition hover:border-clinical hover:text-clinical">
      {label}
    </Link>
  );
}
