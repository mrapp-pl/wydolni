import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChipLink } from "./ChipLink";
import { TEXTAREA_CLASS } from "./layout";

describe("ChipLink", () => {
  it("is one 44 px pill link with the label", () => {
    const html = renderToStaticMarkup(<ChipLink href="/kalkulatory/tempo">Tempo</ChipLink>);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/kalkulatory/tempo"');
    expect(html).toContain("min-h-11");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("Tempo");
  });

  it("renders the optional icon before the label", () => {
    const html = renderToStaticMarkup(<ChipLink href="/x" icon={<svg data-testid="i" />}>Nazwa</ChipLink>);
    expect(html.indexOf("<svg")).toBeLessThan(html.indexOf("Nazwa"));
  });
});

describe("TEXTAREA_CLASS", () => {
  it("matches the field look: strong border, control radius, visible focus", () => {
    expect(TEXTAREA_CLASS).toContain("border-line-strong");
    expect(TEXTAREA_CLASS).toContain("rounded-control");
    expect(TEXTAREA_CLASS).toContain("focus-visible:border-accent");
  });
});
