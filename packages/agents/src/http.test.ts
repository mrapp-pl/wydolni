import { describe, expect, it, vi } from "vitest";
import { createPoliteFetcher, type FetchLike } from "./http";

type Route = { status?: number; type?: string; body?: string; headers?: Record<string, string> };

function makeFetch(routes: Record<string, Route | "throw">) {
  const calls: string[] = [];
  const impl: FetchLike = async (url) => {
    calls.push(url);
    const route = routes[url];
    if (route === "throw") throw new Error("network");
    const r = route ?? { status: 404, type: "text/plain", body: "" };
    return new Response(r.body ?? "", {
      status: r.status ?? 200,
      headers: { "content-type": r.type ?? "text/html", ...(r.headers ?? {}) },
    });
  };
  return { impl, calls };
}

const base = { userAgent: "WydolniBot/1.0", robotsToken: "WydolniBot" };
const PAGE = "https://example.pl/news/a";

describe("createPoliteFetcher", () => {
  it("pobiera stronę, gdy robots.txt i TDM pozwalają", async () => {
    const { impl } = makeFetch({
      "https://example.pl/robots.txt": { type: "text/plain", body: "User-agent: *\nAllow: /" },
      [PAGE]: { body: "<p>Treść</p>" },
    });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: true, contentType: "text/html", body: "<p>Treść</p>" });
  });

  it("odrzuca niepoprawny adres bez żadnego zapytania", async () => {
    const { impl, calls } = makeFetch({});
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get("nie-adres");
    expect(res).toEqual({ ok: false, url: "nie-adres", reason: "niepoprawny adres" });
    expect(calls).toHaveLength(0);
  });

  it("pomija wykluczone hosty (także subdomeny i www) bez pobierania robots.txt", async () => {
    const { impl, calls } = makeFetch({});
    const fetcher = createPoliteFetcher({ ...base, blockedHosts: ["example.pl"], fetchImpl: impl });
    for (const url of [PAGE, "https://www.example.pl/x", "https://blog.example.pl/x"]) {
      const res = await fetcher.get(url);
      expect(res.ok).toBe(false);
    }
    expect(calls).toHaveLength(0);
  });

  it("nie blokuje hosta, który tylko kończy się tak samo jak wykluczony", async () => {
    const { impl } = makeFetch({ "https://notexample.pl/p": { body: "ok" } });
    const res = await createPoliteFetcher({ ...base, blockedHosts: ["example.pl"], fetchImpl: impl }).get(
      "https://notexample.pl/p",
    );
    expect(res.ok).toBe(true);
  });

  it("respektuje Disallow z robots.txt", async () => {
    const { impl, calls } = makeFetch({
      "https://example.pl/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /news" },
      [PAGE]: { body: "x" },
    });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: false, reason: "robots.txt blokuje tę ścieżkę" });
    expect(calls).not.toContain(PAGE);
  });

  it("blokada bota AI w robots.txt = zastrzeżenie TDM", async () => {
    const { impl } = makeFetch({
      "https://example.pl/robots.txt": { type: "text/plain", body: "User-agent: GPTBot\nDisallow: /" },
      [PAGE]: { body: "x" },
    });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toContain("TDM");
  });

  it("robots.txt 5xx = fail-closed", async () => {
    const { impl } = makeFetch({ "https://example.pl/robots.txt": { status: 503 } });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: false });
    if (!res.ok) expect(res.reason).toContain("fail-closed");
  });

  it("brak robots.txt (404) i miękki 404 w HTML oznaczają „wszystko wolno”", async () => {
    for (const robots of [{ status: 404 }, { type: "text/html", body: "<html>Disallow: /</html>" }]) {
      const { impl } = makeFetch({ "https://example.pl/robots.txt": robots, [PAGE]: { body: "ok" } });
      const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
      expect(res.ok).toBe(true);
    }
  });

  it("robots.txt jest pobierany raz na origin", async () => {
    const { impl, calls } = makeFetch({
      "https://example.pl/robots.txt": { type: "text/plain", body: "" },
      [PAGE]: { body: "a" },
      "https://example.pl/news/b": { body: "b" },
    });
    const fetcher = createPoliteFetcher({ ...base, fetchImpl: impl });
    await fetcher.get(PAGE);
    await fetcher.get("https://example.pl/news/b");
    expect(calls.filter((c) => c.endsWith("/robots.txt"))).toHaveLength(1);
    expect(calls.filter((c) => c.endsWith("/tdmrep.json"))).toHaveLength(1);
  });

  it("tdmrep.json z zastrzeżeniem dla ścieżki blokuje pobranie, dla innej ścieżki nie", async () => {
    const tdm: Route = {
      type: "application/json",
      body: JSON.stringify([{ location: "/news/*", "tdm-reservation": 1 }]),
    };
    const { impl } = makeFetch({
      "https://example.pl/.well-known/tdmrep.json": tdm,
      [PAGE]: { body: "x" },
      "https://example.pl/inne": { body: "ok" },
    });
    const fetcher = createPoliteFetcher({ ...base, fetchImpl: impl });
    const blocked = await fetcher.get(PAGE);
    expect(blocked).toMatchObject({ ok: false, reason: "tdmrep.json: zastrzeżenie TDM" });
    expect((await fetcher.get("https://example.pl/inne")).ok).toBe(true);
  });

  it("zepsuty tdmrep.json jest ignorowany", async () => {
    const { impl } = makeFetch({
      "https://example.pl/.well-known/tdmrep.json": { type: "application/json", body: "{nie json" },
      [PAGE]: { body: "ok" },
    });
    expect((await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE)).ok).toBe(true);
  });

  it("nagłówek tdm-reservation: 1 blokuje treść", async () => {
    const { impl } = makeFetch({ [PAGE]: { body: "x", headers: { "tdm-reservation": "1" } } });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: false, reason: "nagłówek tdm-reservation: 1" });
  });

  it("meta tdm-reservation na stronie blokuje treść", async () => {
    const { impl } = makeFetch({
      [PAGE]: { body: '<html><head><meta name="tdm-reservation" content="1"></head><body>x</body></html>' },
    });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: false, reason: "meta tdm-reservation na stronie" });
  });

  it("pomija treści płatne i za logowaniem (401/402/403)", async () => {
    for (const status of [401, 402, 403]) {
      const { impl } = makeFetch({ [PAGE]: { status } });
      const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.reason).toContain(String(status));
    }
  });

  it("inny błąd HTTP zwraca kod w powodzie", async () => {
    const { impl } = makeFetch({ [PAGE]: { status: 500 } });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: false, reason: "HTTP 500" });
  });

  it("błąd sieci na stronie = brak odpowiedzi, a nie wyjątek", async () => {
    const { impl } = makeFetch({ [PAGE]: "throw" });
    const res = await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    expect(res).toMatchObject({ ok: false, reason: "brak odpowiedzi (sieć lub limit czasu)" });
  });

  it("wysyła nagłówek user-agent i limit czasu", async () => {
    const impl = vi.fn<FetchLike>(async () => new Response("ok", { status: 200, headers: { "content-type": "text/html" } }));
    await createPoliteFetcher({ ...base, fetchImpl: impl }).get(PAGE);
    const init = impl.mock.calls.at(-1)?.[1];
    expect(init?.headers).toMatchObject({ "user-agent": "WydolniBot/1.0" });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });
});
