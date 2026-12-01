// „Uprzejme” pobieranie: najpierw robots.txt (z zasadą botów AI) i /.well-known/tdmrep.json, potem strona.
// Bez omijania logowania i paywalli; treść zostaje w pamięci (zapisujemy najwyżej odcisk n-gramów).

import { hasTdmMetaReservation } from "./html";
import { robotsVerdict } from "./robots";
import { AI_AGENT_TOKENS } from "./rules";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type PoliteOptions = {
  userAgent: string;
  robotsToken: string;
  /** Hosty wykluczone w sources.json (fetch = none) — nie pobieramy nawet robots.txt. */
  blockedHosts?: string[];
  fetchImpl?: FetchLike;
  timeoutMs?: number;
};

export type PoliteResult =
  | { ok: true; url: string; contentType: string; body: string }
  | { ok: false; url: string; reason: string };

type TdmEntry = { location?: string; "tdm-reservation"?: number | string };

export function createPoliteFetcher(options: PoliteOptions) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 15000;
  const robotsCache = new Map<string, string>();
  const tdmCache = new Map<string, TdmEntry[]>();

  async function raw(url: string): Promise<Response | null> {
    try {
      return await fetchImpl(url, {
        headers: { "user-agent": options.userAgent, accept: "*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return null;
    }
  }

  async function robotsFor(origin: string): Promise<string> {
    const cached = robotsCache.get(origin);
    if (cached !== undefined) return cached;
    const res = await raw(`${origin}/robots.txt`);
    const type = res?.headers.get("content-type") ?? "";
    // Brak pliku (4xx) = wszystko wolno; HTML zamiast robots.txt (miękki 404) traktujemy jak brak pliku.
    const text = res && res.ok && !type.includes("html") ? await res.text() : "";
    if (res && res.status >= 500) throw new Error(`robots.txt niedostępny (${res.status}) — fail-closed`);
    robotsCache.set(origin, text);
    return text;
  }

  async function tdmFor(origin: string): Promise<TdmEntry[]> {
    const cached = tdmCache.get(origin);
    if (cached) return cached;
    const res = await raw(`${origin}/.well-known/tdmrep.json`);
    let entries: TdmEntry[] = [];
    if (res?.ok && (res.headers.get("content-type") ?? "").includes("json")) {
      try {
        const parsed = (await res.json()) as unknown;
        if (Array.isArray(parsed)) entries = parsed as TdmEntry[];
      } catch {
        entries = [];
      }
    }
    tdmCache.set(origin, entries);
    return entries;
  }

  async function get(url: string): Promise<PoliteResult> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return { ok: false, url, reason: "niepoprawny adres" };
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (options.blockedHosts?.some((h) => host === h || host.endsWith(`.${h}`))) {
      return { ok: false, url, reason: "źródło wykluczone w sources.json (fetch: none)" };
    }
    let robots: string;
    try {
      robots = await robotsFor(parsed.origin);
    } catch (error) {
      return { ok: false, url, reason: (error as Error).message };
    }
    const verdict = robotsVerdict(robots, `${parsed.pathname}${parsed.search}`, options.robotsToken, AI_AGENT_TOKENS);
    if (!verdict.allowed) return { ok: false, url, reason: verdict.reason ?? "robots.txt" };

    const tdm = await tdmFor(parsed.origin);
    const reserved = tdm.some((entry) => {
      if (String(entry["tdm-reservation"]) !== "1") return false;
      const location = (entry.location ?? "/").replace(/\*$/, "");
      return parsed.pathname.startsWith(location.startsWith("/") ? location : `/${location}`);
    });
    if (reserved) return { ok: false, url, reason: "tdmrep.json: zastrzeżenie TDM" };

    const res = await raw(url);
    if (!res) return { ok: false, url, reason: "brak odpowiedzi (sieć lub limit czasu)" };
    if (res.headers.get("tdm-reservation") === "1") return { ok: false, url, reason: "nagłówek tdm-reservation: 1" };
    if (res.status === 401 || res.status === 402 || res.status === 403) {
      return { ok: false, url, reason: `dostęp ograniczony (${res.status}) — pomijamy treści płatne i za logowaniem` };
    }
    if (!res.ok) return { ok: false, url, reason: `HTTP ${res.status}` };
    const body = await res.text();
    if (hasTdmMetaReservation(body)) return { ok: false, url, reason: "meta tdm-reservation na stronie" };
    return { ok: true, url: res.url || url, contentType: res.headers.get("content-type") ?? "", body };
  }

  return { get };
}
