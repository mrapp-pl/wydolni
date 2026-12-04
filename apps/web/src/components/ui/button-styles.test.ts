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
  it.each(["primary", "secondary", "ghost", "danger"] as const)("%s has a coarse-pointer active style", (variant) => {
    expect(buttonClasses(variant, "md")).toContain("pointer-coarse:active:");
  });
});
