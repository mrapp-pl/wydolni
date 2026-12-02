import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Page from "./page";

describe("/tabela-tempa/ile-krokow", () => {
  it("renders the distance column headers from the translation keys", () => {
    const html = renderToStaticMarkup(Page());
    for (const label of ["5 km", "10 km", "Półmaraton", "Maraton"]) {
      expect(html).toMatch(new RegExp(`<th scope="col"[^>]*>${label}</th>`));
    }
  });
  it("has no Polish distance literals in the page source", () => {
    const src = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(src).not.toMatch(/"(Półmaraton|Maraton)"/);
  });
});
