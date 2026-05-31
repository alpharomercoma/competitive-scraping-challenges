import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getEntity } from "@/lib/server/answer-keys/statehouse";
import { agentEmailImgPath } from "@/lib/statehouse";

export const dynamic = "force-dynamic";

export default async function EntityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = getEntity(id);
  if (!e) notFound();

  const cookieStore = await cookies();
  const team = await teamFromToken(cookieStore.get("reg_team")?.value ?? null);
  if (team) {
    await recordFirstSeen("statehouse", team.teamId);
    await recordHit("statehouse", team.teamId);
  }
  const nonce = team ? scrapeNonce("statehouse", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link href="/statehouse" className="text-[12px] text-[#0b3d62] hover:underline">← Back to search</Link>

      <div className="mt-4 rounded border border-[#cfd9e2] bg-white">
        <div className="border-b border-[#e6ebf1] bg-[#f6f9fc] px-6 py-4">
          <div className="text-[11px] uppercase tracking-wider text-[#5a6b7b]">Business ID {e.businessId}</div>
          <h1 className="mt-1 text-xl font-semibold text-[#0b3d62]">{e.name}</h1>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 px-6 py-5 text-[13px] sm:grid-cols-3">
          <Field label="Entity Type" v={e.type} />
          <Field label="Status" v={e.status} />
          <Field label="Formation Date" v={e.formationDate} />
          <Field label="Registered Agent" v={e.registeredAgent} />
          <div className="sm:col-span-2"><Field label="Principal Office Address" v={e.principalAddress} /></div>
        </dl>

        <div className="border-t border-[#e6ebf1] px-6 py-5">
          <div className="text-[12px] font-semibold text-[#0b3d62]">Registered Agent — Email of Record</div>
          <p className="mt-1 text-[11px] text-[#5a6b7b]">On file as a scanned record. OCR the image to read it (not present in the page text or any API).</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={agentEmailImgPath(e.businessId)} alt="Registered agent email of record (scanned)" width={520} height={110}
            className="mt-3 rounded border border-[#cfd9e2]" />
        </div>
      </div>

      <div className="mt-5 rounded border border-dashed border-[#b8902f] bg-[#fff8e8] px-6 py-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a6a18]">Your submission token</div>
        {nonce ? (
          <code className="mt-2 block break-all rounded border border-[#e6ebf1] bg-white px-3 py-2 font-mono text-[13px] text-[#8a6a18]">{nonce}</code>
        ) : (
          <p className="mt-1 text-[13px] text-[#5a6b7b]">Activate your team token on the <Link href="/statehouse" className="text-[#0b3d62] underline">search page</Link> to reveal it.</p>
        )}
      </div>
    </div>
  );
}

function Field({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wider text-[#5a6b7b]">{label}</dt>
      <dd className="mt-0.5 text-[#15212e]">{v}</dd>
    </div>
  );
}
