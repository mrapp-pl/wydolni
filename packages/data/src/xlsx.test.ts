import { describe, expect, it } from "vitest";
import { readStoredZip } from "./xlsx-read";
import { buildXlsx, columnName, crc32, escapeXml, excelDate, sheetName, xlsxParts } from "./xlsx";

describe("xlsx — pomocnicze", () => {
  it("crc32 jak w ZIP (wektor testowy „123456789”)", () => {
    expect(crc32(new TextEncoder().encode("123456789")).toString(16)).toBe("cbf43926");
  });

  it("nazwy kolumn, daty Excela, znaki XML", () => {
    expect([0, 25, 26, 51, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "AZ", "ZZ", "AAA"]);
    expect(excelDate("1900-03-01")).toBe(61);
    expect(excelDate("2026-11-02")).toBe(46328);
    expect(excelDate("2026-13-40x")).toBeNull();
    expect(escapeXml('a<b & "c"\u0001')).toBe("a&lt;b &amp; &quot;c&quot;");
  });

  it("nazwy arkuszy: ≤ 31 znaków, bez znaków zakazanych, unikalne", () => {
    const taken = new Set<string>();
    expect(sheetName("Plan vs wykonanie", taken)).toBe("Plan vs wykonanie");
    expect(sheetName("plan vs wykonanie", taken)).toBe("plan vs wykonanie 2");
    expect(sheetName("A/B:C*D?E[F]G\\H", taken)).toBe("A B C D E F G H");
    expect(sheetName("x".repeat(40), taken)).toHaveLength(31);
  });
});

describe("buildXlsx", () => {
  it("pakiet z arkuszami, nagłówkiem, liczbami, datami i tekstem z polskimi znakami", () => {
    const bytes = buildXlsx([
      {
        name: "Dziennik kalorii",
        columns: [{ header: "Data", width: 12 }, { header: "Nazwa" }, { header: "kcal" }],
        rows: [
          [{ date: "2026-11-02" }, "Płatki <owsiane> & mleko", 359.3],
          [null, "", Number.NaN],
        ],
      },
      { name: "Buty", columns: [{ header: "Para" }], rows: [] },
    ]);
    const files = readStoredZip(bytes);
    expect([...files.keys()]).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
    ]);
    expect(files.get("xl/workbook.xml")).toContain('<sheet name="Dziennik kalorii" sheetId="1" r:id="rId1"/>');
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain('<c r="A1" t="inlineStr" s="1"><is><t xml:space="preserve">Data</t></is></c>');
    expect(sheet).toContain('<c r="A2" s="2"><v>46328</v></c>');
    expect(sheet).toContain("Płatki &lt;owsiane&gt; &amp; mleko");
    expect(sheet).toContain('<c r="C2"><v>359.3</v></c>');
    expect(sheet).toContain('<row r="3"></row>'); // puste i NaN pominięte
    expect(sheet).toContain('<col min="1" max="1" width="12" customWidth="1"/>');
    expect(files.get("[Content_Types].xml")).toContain("/xl/worksheets/sheet2.xml");
  });

  it("wynik powtarzalny i bez arkuszy błąd", () => {
    const sheets = [{ name: "A", columns: [{ header: "x" }], rows: [[1]] }];
    expect(buildXlsx(sheets)).toEqual(buildXlsx(sheets));
    expect(() => xlsxParts([])).toThrow();
  });
});
