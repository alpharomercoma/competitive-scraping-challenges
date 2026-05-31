import { NextRequest, NextResponse } from "next/server";
import { resolveTeam, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { guard, limitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/net";
import { checkSiteGeoFromHeaders } from "@/lib/geo";
import { rotationGate, rotationEnabled } from "@/lib/server/rotation";
import { verifySessionCookie } from "@/lib/tokens";
import { originLatency } from "@/lib/server/latency";
import { viewStateFields, decodeAndVerify, nextCursor, prevCursor, type SearchCursor } from "@/lib/server/viewstate";
import { getStatehousePage, countMatches } from "@/lib/server/answer-keys/statehouse";
import { STATEHOUSE_PAGE_SIZE } from "@/lib/statehouse";

export const runtime = "nodejs";
export const maxDuration = 30;

const SCOPE = "statehouse";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Render the ASP.NET-style results page: a table + the signed __VIEWSTATE /
 *  __EVENTVALIDATION hidden fields + a __doPostBack pager. */
function renderPage(cursor: SearchCursor): string {
  const pageData = getStatehousePage(cursor);
  const { viewState, eventValidation } = viewStateFields({ ...cursor, page: pageData.page });
  const rows = pageData.items
    .map(
      (e) => `<tr>
      <td><a href="/statehouse/${esc(e.businessId)}">${esc(e.businessId)}</a></td>
      <td>${esc(e.name)}</td><td>${esc(e.type)}</td>
      <td class="st">${esc(e.status)}</td><td>${esc(e.formationDate)}</td></tr>`
    )
    .join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Business Search Results — Office of the Secretary of State</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;background:#f4f6f9;color:#1b2733;margin:0}
header{background:#0b3d62;color:#fff;padding:14px 22px;font-size:15px}
.wrap{max-width:960px;margin:18px auto;background:#fff;border:1px solid #d7dee6;padding:18px}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{padding:7px 9px;border-bottom:1px solid #e6ebf1;text-align:left}
th{background:#eef3f8;color:#0b3d62}.st{font-variant:small-caps}
.pager{margin-top:14px;display:flex;gap:8px;align-items:center}
button{background:#0b3d62;color:#fff;border:0;padding:7px 14px;cursor:pointer;font-size:13px}
.meta{color:#5a6b7b;font-size:12px;margin:6px 0 12px}</style></head>
<body><header>Office of the Secretary of State · Business Services Division — <strong>Entity Search Results</strong></header>
<div class="wrap">
<div class="meta">Showing page <b>${pageData.page}</b> of <b>${pageData.totalPages}</b> · ${pageData.total} record(s) matched
&nbsp;|&nbsp; Query: "${esc(cursor.q || "(all)")}" · ${esc(cursor.searchType)} · ${esc(cursor.nameType)}</div>
<table><thead><tr><th>Business ID</th><th>Entity Name</th><th>Type</th><th>Status</th><th>Formation Date</th></tr></thead>
<tbody>${rows}</tbody></table>
<form method="post" action="/api/statehouse/search" class="pager">
<input type="hidden" name="__VIEWSTATE" value="${viewState}">
<input type="hidden" name="__EVENTVALIDATION" value="${eventValidation}">
<input type="hidden" name="__RequestVerificationToken" value="${eventValidation.slice(0, 16)}">
<button type="submit" name="__EVENTARGUMENT" value="Page$Prev">&laquo; Previous</button>
<button type="submit" name="__EVENTARGUMENT" value="Page$Next">Next &raquo;</button>
<span class="meta">(results page through __doPostBack — re-POST the __VIEWSTATE)</span>
</form></div></body></html>`;
}

function html(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

async function handle(req: NextRequest, fields: Record<string, string>): Promise<Response> {
  // Honeypot: a hidden field real users never fill.
  if ((fields.txtConfirmEmail ?? "").trim() !== "") {
    return html(`<!doctype html><p>Request rejected.</p>`, 403);
  }
  // US-only jurisdiction.
  const geo = checkSiteGeoFromHeaders(SCOPE, req.headers);
  if (!geo.allowed) {
    return html(`<!doctype html><p>This service is available only within the ${esc(geo.rule?.label ?? "United States")}.</p>`, 451);
  }
  // Search CAPTCHA must be cleared first.
  if (!(await verifySessionCookie(req.cookies.get("reg_math_ok")?.value, "statehouse-math"))) {
    return NextResponse.json({ error: "Search verification required — solve the CAPTCHA at /api/statehouse/captcha." }, { status: 403 });
  }
  const team = await resolveTeam(req, req.cookies.get("reg_team")?.value);
  if (!team) return NextResponse.json({ error: "Missing or invalid team token." }, { status: 401 });

  const ip = clientIp(req);
  const limit = await guard(SCOPE, [team.teamId, ip]);
  if (!limit.ok) return limitResponse(limit);
  if (rotationEnabled()) {
    const rot = await rotationGate(SCOPE, team.teamId, ip);
    if (!rot.ok) return limitResponse(rot);
  }
  await recordFirstSeen(SCOPE, team.teamId);
  await recordHit(SCOPE, team.teamId);
  await originLatency(SCOPE); // AJAX "loadmask" delay

  // Pagination postback: verify the prior __VIEWSTATE and advance.
  const prior = decodeAndVerify(fields.__VIEWSTATE, fields.__EVENTVALIDATION);
  if (fields.__VIEWSTATE || fields.__EVENTVALIDATION) {
    if (!prior) {
      return NextResponse.json({ error: "Invalid postback state (__EVENTVALIDATION mismatch)." }, { status: 403 });
    }
    const arg = fields.__EVENTARGUMENT ?? "";
    const cursor = arg === "Page$Prev" ? prevCursor(prior) : nextCursor(prior, STATEHOUSE_PAGE_SIZE);
    return html(renderPage(cursor));
  }

  // Fresh search.
  const q = (fields.txtBusinessName ?? "").trim();
  const searchType = fields.SearchType || "StartsWith";
  const nameType = fields.ddlNameType || "Business Name";
  const total = countMatches(q, searchType, nameType);
  const cursor: SearchCursor = { q, searchType, nameType, page: 1, total, iat: Math.floor(Date.now() / 1000) };
  return html(renderPage(cursor));
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const fields: Record<string, string> = {};
  if (form) for (const [k, v] of form.entries()) fields[k] = typeof v === "string" ? v : "";
  return handle(req, fields);
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const fields: Record<string, string> = {};
  for (const [k, v] of sp.entries()) fields[k] = v;
  return handle(req, fields);
}
