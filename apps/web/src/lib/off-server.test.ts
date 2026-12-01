import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const product = (code: string) => ({ code, product_name: `Produkt ${code}`, nutriments: { "energy-kcal_100g": 100 } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// Stan limitów i cache jest w module — każdy test dostaje świeży moduł.
async function load() {
  vi.resetModules();
  return (await import("./off-server")).searchOff;
}

describe("searchOff", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("zwraca produkty i buforuje to samo zapytanie (bez drugiego żądania)", async () => {
    const searchOff = await load();
    fetchMock.mockResolvedValue(json({ products: [product("12345678")] }));
    const first = await searchOff("Chleb");
    expect(first).toMatchObject({ ok: true, products: [{ code: "12345678" }] });
    const second = await searchOff("chleb");
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("po 5 minutach pyta ponownie", async () => {
    const searchOff = await load();
    fetchMock.mockImplementation(async () => json({ products: [product("12345678")] }));
    await searchOff("chleb");
    vi.setSystemTime(new Date("2026-11-30T10:05:01Z"));
    await searchOff("chleb");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("limituje wyszukiwania do 10 na minutę, a po minucie odblokowuje", async () => {
    const searchOff = await load();
    fetchMock.mockImplementation(async () => json({ products: [] }));
    for (let i = 0; i < 10; i++) expect((await searchOff(`zapytanie ${i}`)).ok).toBe(true);
    expect(await searchOff("jedenaste")).toEqual({ ok: false, reason: "rate_limited" });
    vi.setSystemTime(new Date("2026-11-30T10:01:01Z"));
    expect((await searchOff("jedenaste")).ok).toBe(true);
  });

  it("kody kreskowe mają osobny limit (15 na minutę) niż wyszukiwanie", async () => {
    const searchOff = await load();
    fetchMock.mockImplementation(async () => json({ product: product("5900000000001") }));
    for (let i = 0; i < 15; i++) expect((await searchOff(`59000000000${String(i).padStart(2, "0")}`)).ok).toBe(true);
    expect(await searchOff("5900000000099")).toEqual({ ok: false, reason: "rate_limited" });
    fetchMock.mockImplementation(async () => json({ products: [] }));
    expect((await searchOff("mleko")).ok).toBe(true);
  });

  it("nieznany kod kreskowy (404) to pusta lista, nie błąd", async () => {
    const searchOff = await load();
    fetchMock.mockResolvedValue(json({}, 404));
    expect(await searchOff("5900000000001")).toEqual({ ok: true, products: [] });
  });

  it("przy 5xx wyszukiwarki używa starego API", async () => {
    const searchOff = await load();
    fetchMock.mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ products: [product("12345678")] }));
    const result = await searchOff("ser");
    expect(result).toMatchObject({ ok: true, products: [{ code: "12345678" }] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("429 z OFF i błędy sieci mapuje na stabilne powody", async () => {
    const searchOff = await load();
    fetchMock.mockResolvedValueOnce(json({}, 429));
    expect(await searchOff("jajka")).toEqual({ ok: false, reason: "rate_limited" });
    fetchMock.mockResolvedValueOnce(json({}, 400));
    expect(await searchOff("masło")).toEqual({ ok: false, reason: "upstream" });
    fetchMock.mockRejectedValueOnce(new Error("timeout"));
    expect(await searchOff("woda")).toEqual({ ok: false, reason: "upstream" });
  });

  it("wysyła nagłówek User-Agent wymagany przez OFF", async () => {
    const searchOff = await load();
    fetchMock.mockResolvedValue(json({ products: [] }));
    await searchOff("ryż");
    const init = fetchMock.mock.calls[0]?.[1];
    expect((init?.headers as Record<string, string>)["User-Agent"]).toBeTruthy();
  });
});
