import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

describe("dzisiejsza data (Europe/Warsaw)", () => {
  it("dzisiaj liczy todayLocal(), a nie warsawLocalDate(new Date().toISOString())", () => {
    const roots = [join(__dirname, "../.."), join(__dirname, "../../../../mobile/src")];
    const bad = roots.flatMap((r) => sources(r)).filter((f) => /warsawLocalDate\(\s*new Date\(\)\.toISOString\(\)\s*\)/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
