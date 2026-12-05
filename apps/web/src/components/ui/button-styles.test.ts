import { describe, expect, it } from "vitest";
import { buttonClasses } from "./button-styles";

// A long label (e.g. "Skopiuj jako wiadomość do grupy") must wrap on a 320 px phone instead of
// pushing the page sideways; on wider screens the label stays on one line.
describe("buttonClasses", () => {
  it.each(["md", "sm"] as const)("wraps long labels on phones (%s)", (size) => {
    const cls = buttonClasses("secondary", size).split(" ");
    expect(cls).not.toContain("whitespace-nowrap");
    expect(cls).toContain("sm:whitespace-nowrap");
    expect(cls).toContain("text-center");
  });

  it("keeps vertical padding that fits the minimum height", () => {
    expect(buttonClasses("primary", "md")).toContain("py-1.5");
  });
});

describe("pressed state on touch", () => {
  it.each(["primary", "secondary", "ghost", "danger", "dangerOutline", "dangerSolid"] as const)("%s has a coarse-pointer active style", (variant) => {
    expect(buttonClasses(variant, "md")).toContain("btn-press");
  });
});

describe("destructive variants", () => {
  it("are pills with the danger colour, never the brand accent", () => {
    for (const v of ["danger", "dangerOutline", "dangerSolid"] as const) {
      const cls = buttonClasses(v, "md");
      expect(cls).toContain("rounded-pill");
      expect(cls).toContain("pointer-coarse:min-h-11");
      expect(cls).toMatch(/bad/);
      expect(cls).not.toContain("bg-accent");
    }
  });
  it("outline has a border, solid has a filled background", () => {
    expect(buttonClasses("dangerOutline", "md")).toContain("border-bad");
    expect(buttonClasses("dangerSolid", "md")).toContain("bg-bad");
  });
});
