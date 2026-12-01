// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GroupSessionFallback, IntervalTimerFallback, IntervalTimesFallback, PaceBandFallback, RunWalkDayFallback, StartCardFallback } from "./ToolFallbacks";

describe("domyślny stan narzędzi w HTML bez JavaScriptu (#610)", () => {
  it("tabliczka tempa: tabela 10 km w 50:00 z trzema scenariuszami i metą", () => {
    const html = renderToStaticMarkup(<PaceBandFallback />);
    expect(html).toContain("<table");
    expect(html).toContain("50:00");
    expect(html).toMatch(/Plan/);
    expect(html).toMatch(/Ostrożnie/);
    expect(html).toMatch(/Zły dzień/);
    expect(html).toMatch(/meta/);
  });

  it("czasy odcinków: tabela dla 4:30 min/km, 400 m = 1:48", () => {
    const html = renderToStaticMarkup(<IntervalTimesFallback />);
    expect(html).toContain("<table");
    expect(html).toContain("400 m");
    expect(html).toContain("1:48");
    expect(html).toContain("4:30");
  });

  it("marszobieg: tabela odcinków sesji 30 min dla pierwszego razu", () => {
    const html = renderToStaticMarkup(<RunWalkDayFallback />);
    expect(html).toContain("<table");
    expect(html).toContain("30 min");
  });

  it("karta startu: tabela co 5 km dla 10 km w 50:00 (tempo 5:00)", () => {
    const html = renderToStaticMarkup(<StartCardFallback />);
    expect(html).toContain("<table");
    expect(html).toContain("25:00");
    expect(html).toContain("50:00");
    expect(html).toContain("5:00");
    expect(html).toContain("Przykład: 10 km w 50:00");
  });

  it("trening grupowy: tabela dwóch grup (A i B) dla 5 × 1000 m, grupa A startuje od razu", () => {
    const html = renderToStaticMarkup(<GroupSessionFallback />);
    expect(html).toContain("<table");
    expect(html).toContain("5 × 1000 m");
    expect(html).toContain(">A<");
    expect(html).toContain(">B<");
    expect(html).toContain("Przykład");
  });

  it("stoper interwałów: tabela etapów domyślnego szablonu 6 × 3 min", () => {
    const html = renderToStaticMarkup(<IntervalTimerFallback />);
    expect(html).toContain("<table");
    expect(html).toContain("Rozgrzewka");
    expect(html).toContain("3:00");
    expect(html).toContain("Schłodzenie");
    expect(html).toContain("6 × 3 min");
  });
});
