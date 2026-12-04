import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "./Card";

describe("Card", () => {
  it("domyślnie jest sekcją", () => {
    expect(renderToStaticMarkup(<Card>a</Card>)).toMatch(/^<section /);
  });

  it("as=\"div\" renderuje div (grupa w <dl>)", () => {
    const html = renderToStaticMarkup(<Card as="div">a</Card>);
    expect(html).toMatch(/^<div /);
    expect(html).not.toContain("<section");
  });
});

describe("Card variants", () => {
  it("as=\"nav\" renders a nav landmark with the shared surface", () => {
    const html = renderToStaticMarkup(<Card as="nav" aria-label="x">a</Card>);
    expect(html).toMatch(/^<nav /);
    expect(html).toContain("rounded-card border border-line bg-surface");
  });

  it("flush clips content and drops the inner padding", () => {
    const html = renderToStaticMarkup(<Card flush>a</Card>);
    expect(html).toContain("overflow-hidden");
    expect(html).not.toContain("p-4");
  });
});
