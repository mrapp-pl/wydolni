import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("home hero layout (#1729)", () => {
  const html = renderToStaticMarkup(<Home />);
  const hero = html.slice(html.indexOf('data-testid="home-hero"'));

  it("uses two columns from lg so the right half of the first screen is not empty", () => {
    expect(hero.slice(0, 300)).toContain("lg:grid-cols-2");
  });

  it("keeps the mobile order: heading, calculator card, then the buttons", () => {
    const h1 = hero.indexOf("<h1");
    const card = hero.indexOf("aria-labelledby");
    const cta = hero.indexOf('href="/kalkulatory"');
    expect(h1).toBeGreaterThan(-1);
    expect(card).toBeGreaterThan(h1);
    expect(cta).toBeGreaterThan(card);
  });

  it("places the card in the right column and spans both rows", () => {
    expect(hero).toContain("lg:col-start-2 lg:row-span-2");
  });
});
