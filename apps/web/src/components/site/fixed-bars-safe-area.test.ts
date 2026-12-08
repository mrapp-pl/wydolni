import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Landscape on a notched phone: `position: fixed; inset-x-0` ignores the body's side padding,
// so every full-width fixed bar must add the left/right safe-area inset itself.
const FILES = ["site/BottomNav.tsx", "panel/PanelNav.tsx", "calc/ResultPeek.tsx"];

describe("fixed bottom bars respect the side safe area", () => {
  it.each(FILES)("%s pads for the left and right inset", (file) => {
    const src = readFileSync(join(__dirname, "..", file), "utf8");
    expect(src).toContain("env(safe-area-inset-left)");
    expect(src).toContain("env(safe-area-inset-right)");
  });
});
