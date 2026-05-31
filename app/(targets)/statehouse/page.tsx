import { cookies } from "next/headers";
import { teamFromToken } from "@/lib/server/teams";
import { SEARCH_TYPES, NAME_TYPES } from "@/lib/statehouse";
import RegistryGate from "./RegistryGate";

export const dynamic = "force-dynamic";

export default async function StatehouseSearch() {
  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("reg_team")?.value ?? null);

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold text-[#0b3d62]">Business Entity Search</h1>
      <p className="mt-2 text-[13px] text-[#3a4a59]">
        Search registered business entities by name, registered agent, or principal. Results are paginated;
        the registered-agent <strong>email of record</strong> appears only on the entity&apos;s detail page (scanned).
        Service is restricted to the United States.
      </p>

      <div className="mt-6">
        <RegistryGate active={Boolean(team)} />
      </div>

      <form method="post" action="/api/statehouse/search" className="mt-6 rounded border border-[#cfd9e2] bg-white p-5">
        {/* honeypot — leave empty; bots that fill every field are rejected */}
        <input type="text" name="txtConfirmEmail" autoComplete="off" tabIndex={-1} aria-hidden
          className="absolute left-[-9999px] h-0 w-0" defaultValue="" />

        <label className="block text-[12px] font-semibold text-[#0b3d62]">Search term</label>
        <input name="txtBusinessName" placeholder="e.g. ACME  (leave blank to browse all)"
          className="mt-1 w-full rounded border border-[#cfd9e2] px-3 py-2 text-[14px] outline-none focus:border-[#0b3d62]" />

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="block text-[12px] font-semibold text-[#0b3d62]">Match</span>
            <div className="mt-1 flex flex-col gap-1 text-[13px]">
              {SEARCH_TYPES.map((s, i) => (
                <label key={s} className="flex items-center gap-2">
                  <input type="radio" name="SearchType" value={s} defaultChecked={i === 0} /> {s}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#0b3d62]">Search by</label>
            <select name="ddlNameType" className="mt-1 w-full rounded border border-[#cfd9e2] px-2 py-2 text-[13px]">
              {NAME_TYPES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        <button type="submit" className="mt-5 rounded bg-[#0b3d62] px-5 py-2 text-[14px] font-semibold text-white hover:bg-[#0a3556]">
          Search
        </button>
        <p className="mt-3 text-[11px] text-[#5a6b7b]">
          Complete access verification above before searching. Results page through ASP.NET
          <code className="mx-1 rounded bg-[#eef2f6] px-1 font-mono">__doPostBack</code> — re-POST the
          <code className="mx-1 rounded bg-[#eef2f6] px-1 font-mono">__VIEWSTATE</code> hidden field to turn the page.
        </p>
      </form>
    </div>
  );
}
