import { describe, expect, it } from "vitest";
import { currentLinkClass } from "./nav-link-class";

describe("currentLinkClass", () => {
  it("swaps the muted colour for ink and underlines (desktop header)", () => {
    const out = currentLinkClass("px-3 text-muted hover:text-ink");
    expect(out).toContain("text-ink underline underline-offset-4");
    expect(out).not.toContain("text-muted");
  });

  it("still underlines when the link is already text-ink (mobile menu)", () => {
    const out = currentLinkClass("flex min-h-12 text-ink");
    expect(out).toContain("underline");
    expect(out).toContain("underline-offset-4");
  });

  it("handles a missing className", () => {
    expect(currentLinkClass(undefined)).toBe("underline underline-offset-4");
  });
});
