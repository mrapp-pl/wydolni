import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MethodLink } from "./MethodLink";

describe("MethodLink", () => {
  it("prowadzi do opisu metody i ma duży cel dotyku", () => {
    const html = renderToStaticMarkup(<MethodLink slug="strefy-tetna" />);
    expect(html).toContain('href="/kalkulatory/strefy-tetna"');
    expect(html).toContain("Jak to liczymy");
    expect(html).toContain("min-h-10");
    expect(html).toContain("pointer-coarse:min-h-11");
  });
});
