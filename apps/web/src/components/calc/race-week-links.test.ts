import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RACE_WEEK_LINKS } from "./race-week-links";

describe("RACE_WEEK_LINKS", () => {
  it.each(Object.entries(RACE_WEEK_LINKS))("%s points to an existing page", (_task, href) => {
    expect(existsSync(join(__dirname, "../../app/(public)", href, "page.tsx"))).toBe(true);
  });
});
