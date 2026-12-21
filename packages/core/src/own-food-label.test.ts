import { describe, expect, it } from "vitest";
import { normalizeBarcode, ownFoodFromLabel } from "./own-food";

describe("normalizeBarcode (#2163)", () => {
  it("accepts valid EAN-13, EAN-8, UPC-A and GTIN-14 and returns one canonical form", () => {
    expect(normalizeBarcode("5900259000002")).toBe("5900259000002");
    expect(normalizeBarcode("5901 2341 2345 7")).toBe("5901234123457");
    expect(normalizeBarcode("96385074")).toBe("96385074"); // EAN-8
    expect(normalizeBarcode("036000291452")).toBe("0036000291452"); // UPC-A with a leading zero → EAN-13
    expect(normalizeBarcode("00036000291452")).toBe("0036000291452"); // GTIN-14
  });
  it("rejects a wrong check digit, letters and other lengths", () => {
    expect(normalizeBarcode("5901234123458")).toBeNull();
    expect(normalizeBarcode("036000291453")).toBeNull();
    expect(normalizeBarcode("59012341234A7")).toBeNull();
    expect(normalizeBarcode("12345")).toBeNull();
    expect(normalizeBarcode("")).toBeNull();
    expect(normalizeBarcode(null)).toBeNull();
  });
});

describe("ownFoodFromLabel (#2163)", () => {
  const base = { name: "Baton owsiany", kcal: "", basis: "100g" as const };

  it("per 100 g: the values as typed, barcode kept in canonical form", () => {
    const r = ownFoodFromLabel({ ...base, kcal: "420", protein: "9", carbs: "60,5", fat: "14", barcode: "036000291452" });
    expect(r).toEqual({
      ok: true,
      values: { name: "Baton owsiany", brand: null, kcal_per_100g: 420, protein_g_per_100g: 9, carbs_g_per_100g: 60.5, fat_g_per_100g: 14, serving_g: null, piece_g: null, glycemic_index: null, barcode: "0036000291452" },
    });
  });

  it("per portion → per 100 g, the portion kept as serving", () => {
    const r = ownFoodFromLabel({ ...base, basis: "portion", portion: "40", kcal: "168", protein: "3,6", carbs: "24", fat: "" });
    expect(r.ok && r.values).toMatchObject({ kcal_per_100g: 420, protein_g_per_100g: 9, carbs_g_per_100g: 60, fat_g_per_100g: null, serving_g: 40 });
  });

  it("out-of-range values after the conversion are refused", () => {
    // 400 kcal per 40 g portion = 1000 kcal / 100 g — impossible
    const r = ownFoodFromLabel({ ...base, basis: "portion", portion: "40", kcal: "400" });
    expect(r).toEqual({ ok: false, errors: { kcal: "range" } });
    expect(ownFoodFromLabel({ ...base, kcal: "120", protein: "120" })).toEqual({ ok: false, errors: { protein: "range" } });
  });

  it("portion is required with the per-portion basis; a bad barcode is an error", () => {
    expect(ownFoodFromLabel({ ...base, basis: "portion", kcal: "100" })).toEqual({ ok: false, errors: { portion: "required" } });
    expect(ownFoodFromLabel({ ...base, kcal: "100", barcode: "5901234123458" })).toEqual({ ok: false, errors: { barcode: "number" } });
    expect(ownFoodFromLabel({ ...base, name: " ", kcal: "" })).toEqual({ ok: false, errors: { name: "required", kcal: "required" } });
  });
});

describe("UPC-E (review on #2185)", () => {
  it("a scanned UPC-E code is valid and maps to the same canonical code as its UPC-A form", () => {
    expect(normalizeBarcode("04252614")).toBe("0042100005264");
    expect(normalizeBarcode("042100005264")).toBe("0042100005264");
    expect(normalizeBarcode("04252615")).toBeNull(); // wrong check digit
    expect(normalizeBarcode("96385074")).toBe("96385074"); // a valid EAN-8 stays EAN-8
  });

  it("the label form saves a product scanned as UPC-E", () => {
    const r = ownFoodFromLabel({ name: "Guma do żucia", basis: "100g", kcal: "200", barcode: "04252614" });
    expect(r.ok && r.values.barcode).toBe("0042100005264");
  });
});
