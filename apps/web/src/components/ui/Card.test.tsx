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
