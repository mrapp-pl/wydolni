import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { JanuaryBlock } from "./JanuaryBlock";

const props = { title: "Na styczeń", lead: "Lead", links: [{ href: "/postanowienie", label: "Plan" }] };

describe("JanuaryBlock (#1179)", () => {
  it("w sezonie pokazuje nagłówek i linki", () => {
    const html = renderToStaticMarkup(<JanuaryBlock today="2027-01-20" {...props} />);
    expect(html).toContain("Na styczeń");
    expect(html).toContain('href="/postanowienie"');
  });
  it("poza sezonem nic nie renderuje", () => {
    expect(renderToStaticMarkup(<JanuaryBlock today="2026-12-01" {...props} />)).toBe("");
  });
});
