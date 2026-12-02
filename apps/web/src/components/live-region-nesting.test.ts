import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// An error alert nested inside a polite live region is announced twice or not at all.
const FILES = ["plan/RunWalkIcsTool.tsx", "calc/WeeklySlotsTool.tsx"];

describe("alert vs status live regions in the calendar and weekly-slot forms", () => {
  for (const file of FILES) {
    const src = readFileSync(join(__dirname, file), "utf8");

    it(`${file}: no live region that contains an alert`, () => {
      expect(src).not.toMatch(/role="status"[^>]*aria-live/);
      const statusBlock = /<div role="status">([\s\S]*?)<\/div>/.exec(src)?.[1] ?? "";
      expect(statusBlock).not.toContain('role="alert"');
    });

    it(`${file}: errors render in one always-mounted alert container, success in a status container`, () => {
      expect(src.match(/role="alert"/g)).toHaveLength(1);
      expect(src.match(/role="status"/g)).toHaveLength(1);
      expect(src).toMatch(/<div role="alert">\s*\{error \? <p className="text-md text-bad">\{error\}<\/p> : null\}\s*<\/div>/);
    });
  }
});
