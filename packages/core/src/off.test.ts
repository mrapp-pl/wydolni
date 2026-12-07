import { describe, expect, it, vi } from "vitest";
import { isBarcode, lookupOff, offLegacySearchUrl, offProductPage, offProductUrl, offSearchUrl, parseOffProduct, parseOffResponse } from "./off";

const product = {
  code: "5900000000017",
  product_name: "Oat flakes",
  product_name_pl: "Płatki owsiane",
  brands: "Marka A, Marka B",
  nutriments: {
    "energy-kcal_100g": 372,
    proteins_100g: "13.5",
    carbohydrates_100g: 58.7,
    sugars_100g: 1.1,
    fat_100g: 7,
    fiber_100g: 10,
    salt_100g: 0.01,
  },
  nova_group: 1,
};

describe("parseOffProduct", () => {
  it("wartości na 100 g, polska nazwa, pierwsza marka", () => {
    expect(parseOffProduct(product)).toEqual({
      code: "5900000000017",
      name: "Płatki owsiane",
      brand: "Marka A",
      kcal: 372,
      proteinG: 13.5,
      carbsG: 58.7,
      sugarG: 1.1,
      fatG: 7,
      fiberG: 10,
      saltG: 0.01,
      novaGroup: 1,
    });
  });

  it("energia z kJ i sól z sodu", () => {
    const p = parseOffProduct({ code: "1", product_name: "X", nutriments: { energy_100g: 1046, sodium_100g: 0.4 } });
    expect(p?.kcal).toBe(250);
    expect(p?.saltG).toBe(1);
    expect(p?.novaGroup).toBeNull();
  });

  it("grupa NOVA tylko 1–4", () => {
    const base = { code: "1", product_name: "X", nutriments: { "energy-kcal_100g": 100 } };
    expect(parseOffProduct({ ...base, nova_group: "4" })?.novaGroup).toBe(4);
    expect(parseOffProduct({ ...base, nova_group: 7 })?.novaGroup).toBeNull();
    expect(parseOffProduct({ ...base, nova_group: 2.5 })?.novaGroup).toBeNull();
  });

  it("odrzuca brak energii, nazwy, kodu i wartości spoza zakresu", () => {
    expect(parseOffProduct({ code: "1", product_name: "X", nutriments: {} })).toBeNull();
    expect(parseOffProduct({ code: "1", nutriments: { "energy-kcal_100g": 100 } })).toBeNull();
    expect(parseOffProduct({ product_name: "X", nutriments: { "energy-kcal_100g": 100 } })).toBeNull();
    expect(parseOffProduct({ code: "1", product_name: "X", nutriments: { "energy-kcal_100g": 5000 } })).toBeNull();
    expect(parseOffProduct("x")).toBeNull();
    expect(parseOffProduct({ code: "1", product_name: "X", nutriments: { "energy-kcal_100g": 100, fat_100g: 140 } })?.fatG).toBeNull();
  });
});

describe("parseOffResponse", () => {
  it("search-a-licious: hits i marki jako lista", () => {
    const hit = { ...product, product_name_pl: undefined, product_name: "Płatki owsiane", brands: ["Vitanella", "X"] };
    expect(parseOffResponse({ hits: [hit] })[0]).toMatchObject({ name: "Płatki owsiane", brand: "Vitanella" });
  });

  it("wyszukiwanie i pojedynczy produkt; bez duplikatów", () => {
    expect(parseOffResponse({ products: [product, product, { code: "2" }] })).toHaveLength(1);
    expect(parseOffResponse({ status: 1, product })).toHaveLength(1);
    expect(parseOffResponse(null)).toEqual([]);
  });
});

describe("adresy", () => {
  it("wyszukiwanie, produkt i strona", () => {
    expect(offSearchUrl(" płatki owsiane ").startsWith("https://search.openfoodfacts.org/search?q=p%C5%82atki+owsiane&")).toBe(true);
    expect(offLegacySearchUrl("x")).toContain("/cgi/search.pl?search_terms=x");
    expect(offProductUrl("5900000000017")).toBe(
      "https://world.openfoodfacts.org/api/v2/product/5900000000017.json?fields=code,product_name,product_name_pl,brands,nutriments,nova_group",
    );
    expect(offProductPage("123")).toBe("https://world.openfoodfacts.org/product/123");
  });

  it("isBarcode", () => {
    expect(isBarcode("5900000000017")).toBe(true);
    expect(isBarcode("1234")).toBe(false);
    expect(isBarcode("mleko")).toBe(false);
  });
});

describe("lookupOff", () => {
  const ok = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });

  it("is unavailable without a server address and never calls fetch", async () => {
    const fetchFn = vi.fn();
    expect(await lookupOff(fetchFn, "  ", "oat flakes")).toEqual({ kind: "unavailable" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("returns an empty ok result for queries under 2 characters without a request", async () => {
    const fetchFn = vi.fn();
    expect(await lookupOff(fetchFn, "https://x.pl", " a ")).toEqual({ kind: "ok", products: [] });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("requests the encoded, trimmed query and strips trailing slashes from the base URL", async () => {
    const fetchFn = vi.fn((url: string) => ok({ products: [{ code: "1" }] })());
    const res = await lookupOff(fetchFn, "https://x.pl//", " płatki owsiane ");
    expect(fetchFn.mock.calls[0]?.[0]).toBe("https://x.pl/api/off?q=p%C5%82atki%20owsiane");
    expect(res).toEqual({ kind: "ok", products: [{ code: "1" }] });
  });

  it("treats a missing or non-array products field as ok-empty", async () => {
    expect(await lookupOff(ok({}), "https://x.pl", "oat")).toEqual({ kind: "ok", products: [] });
    expect(await lookupOff(ok({ products: "x" }), "https://x.pl", "oat")).toEqual({ kind: "ok", products: [] });
  });

  it("maps 429 to rateLimited and other non-OK statuses to error", async () => {
    expect(await lookupOff(ok({}, 429), "https://x.pl", "oat")).toEqual({ kind: "rateLimited" });
    expect(await lookupOff(ok({}, 500), "https://x.pl", "oat")).toEqual({ kind: "error" });
  });

  it("maps a thrown fetch and invalid JSON to error", async () => {
    const boom = async () => {
      throw new Error("offline");
    };
    expect(await lookupOff(boom, "https://x.pl", "oat")).toEqual({ kind: "error" });
    expect(await lookupOff(async () => new Response("not json", { status: 200 }), "https://x.pl", "oat")).toEqual({ kind: "error" });
  });
});
