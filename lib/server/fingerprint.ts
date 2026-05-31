import "server-only";

/**
 * Header-based fingerprint / automation gate (Site 3 "Specimen").
 *
 * Inspects request headers for tell-tale automation signatures. A naive
 * `requests`/`curl`/headless client is blocked; a client that presents a
 * realistic browser fingerprint — exactly what `curl_cffi` impersonation or a
 * stealthed browser provides (real UA, Accept-Language) — passes. Beatable by
 * fingerprint spoofing, which is the lesson.
 */

const AUTOMATION_UA =
  /headless|phantom|selenium|playwright|puppeteer|python-requests|aiohttp|httpx|curl\/|wget|scrapy|go-http-client|libwww|java\/|okhttp|node-fetch|axios/i;

export type FingerprintVerdict = { trusted: boolean; signals: string[]; ua: string };

export function assessFingerprint(headers: Headers): FingerprintVerdict {
  const ua = headers.get("user-agent") ?? "";
  const lang = headers.get("accept-language") ?? "";
  const accept = headers.get("accept") ?? "";
  const signals: string[] = [];

  let uaBad = false;
  if (!ua) {
    signals.push("no-user-agent");
    uaBad = true;
  } else if (AUTOMATION_UA.test(ua)) {
    signals.push("automation-user-agent");
    uaBad = true;
  } else if (!/mozilla\/5\.0/i.test(ua)) {
    signals.push("non-browser-user-agent");
    uaBad = true;
  }

  if (!lang) signals.push("no-accept-language");
  if (!accept) signals.push("no-accept-header");

  // Trusted = browser-like UA + a locale. That's what curl_cffi impersonation
  // and stealthed browsers provide; naive requests/curl clients fail.
  const trusted = !uaBad && Boolean(lang);
  return { trusted, signals, ua };
}
