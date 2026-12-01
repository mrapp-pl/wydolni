import { describe, expect, it } from "vitest";
import { attrNumber, decodeXml, tagNumber, tagText } from "./activity-gpx";
import { scaleNutrients } from "./meals";

describe("decodeXml", () => {
  it("rozwija encje nazwane i numeryczne", () => {
    expect(decodeXml("Bieg &amp; marsz &lt;5 km&gt; &quot;x&quot; &apos;y&apos;")).toBe(`Bieg & marsz <5 km> "x" 'y'`);
    expect(decodeXml("&#65;&#x42;&#X43;")).toBe("ABC");
  });
  it("nieznana encja zostaje bez zmian, a spacje na brzegach są obcinane", () => {
    expect(decodeXml("  a &nieznana; b  ")).toBe("a &nieznana; b");
  });
  it("CDATA zwraca treść bez dekodowania encji", () => {
    expect(decodeXml("<![CDATA[ a &amp; b ]]>")).toBe("a &amp; b");
  });
});

describe("tagText / tagNumber", () => {
  const xml = `<trkpt><gpxtpx:hr>152</gpxtpx:hr><ele>12,5</ele><name><![CDATA[Poranny]]></name><empty></empty></trkpt>`;
  it("czyta element z prefiksem przestrzeni nazw i bez niego", () => {
    expect(tagText(xml, "hr")).toBe("152");
    expect(tagText(xml, "name")).toBe("Poranny");
  });
  it("brak elementu → undefined", () => {
    expect(tagText(xml, "cad")).toBeUndefined();
    expect(tagNumber(xml, "cad")).toBeUndefined();
  });
  it("tagNumber: przecinek dziesiętny, pusty element i nie-liczba", () => {
    expect(tagNumber(xml, "ele")).toBe(12.5);
    expect(tagNumber(xml, "empty")).toBeUndefined();
    expect(tagNumber(xml, "name")).toBeUndefined();
  });
  it("nazwa jest dopasowana jako cały wyraz (hr ≠ hrv)", () => {
    expect(tagText("<hrv>9</hrv>", "hr")).toBeUndefined();
  });
});

describe("attrNumber", () => {
  it("czyta atrybut w cudzysłowie podwójnym i pojedynczym", () => {
    expect(attrNumber(`lat="52.23" lon='21.01'`, "lat")).toBe(52.23);
    expect(attrNumber(`lat="52.23" lon='21.01'`, "lon")).toBe(21.01);
  });
  it("brak atrybutu lub wartość nienumeryczna → undefined", () => {
    expect(attrNumber(`lat="52.23"`, "lon")).toBeUndefined();
    expect(attrNumber(`lat="abc"`, "lat")).toBeUndefined();
  });
});

describe("scaleNutrients", () => {
  const n = { kcal: 200, proteinG: 10, carbsG: 30, fatG: 5 };
  it("skaluje wszystkie składniki", () => {
    expect(scaleNutrients(n, 2)).toEqual({ kcal: 400, proteinG: 20, carbsG: 60, fatG: 10 });
    expect(scaleNutrients(n, 0.5)).toEqual({ kcal: 100, proteinG: 5, carbsG: 15, fatG: 2.5 });
  });
  it("ujemny lub nieskończony współczynnik nie daje ujemnych wartości", () => {
    for (const f of [-1, Number.NaN]) {
      const r = scaleNutrients(n, f);
      expect(Object.values(r).every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    }
  });
});
