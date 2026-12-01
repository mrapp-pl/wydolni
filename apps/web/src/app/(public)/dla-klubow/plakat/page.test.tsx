import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { qrModules, qrPath } from "@/components/site/QrCode";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);

describe("/dla-klubow/plakat", () => {
  it("ma jeden h1, canonical i opis do 160 znaków", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/dla-klubow\/plakat$/);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  });

  it("ma dwa kody QR z nazwą dla czytnika, bez parametrów w adresach", () => {
    expect(html.match(/<svg[^>]*role="img"/g)).toHaveLength(2);
    expect(html).toContain("Kod QR do strony https://www.wydolni.pl/narzedzia/trening-grupowy");
    expect(html).not.toMatch(/Kod QR do strony [^"]*\?/);
  });

  it("ma stopkę wydruku i klasę arkusza do druku", () => {
    expect(html).toContain("print-poster");
    expect(html).toContain("za darmo, bez konta: www.wydolni.pl");
  });
});

describe("qrModules", () => {
  it("daje kwadratową macierz z markerami w rogach i jest deterministyczny", () => {
    const m = qrModules("https://www.wydolni.pl/tabela-tempa/10-km");
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect(m.every((row) => row.length === m.length)).toBe(true);
    expect(m[0]![0]).toBe(true);
    expect(m[0]![m.length - 1]).toBe(true);
    expect(m[m.length - 1]![0]).toBe(true);
    expect(qrPath(m)).toBe(qrPath(qrModules("https://www.wydolni.pl/tabela-tempa/10-km")));
  });
});
