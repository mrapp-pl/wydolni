import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Page, { generateMetadata } from "./page";

describe("/postanowienie (#1179)", () => {
  it("ma frazę noworoczną w title ≤ 50 zn. i linkuje poradnik oraz wyzwanie miesięczne", () => {
    const meta = generateMetadata();
    expect(String(meta?.title)).toMatch(/noworoczne/i);
    expect(String(meta?.title).length).toBeLessThanOrEqual(50);
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain('href="/poradniki/jak-zaczac-biegac"');
    expect(html).toContain('href="/kalkulatory/wyzwanie-miesieczne"');
    expect(html).toMatch(/noworoczne/i);
  });
});
