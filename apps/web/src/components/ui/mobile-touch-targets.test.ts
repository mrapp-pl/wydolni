import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

describe("mobile touch targets", () => {
  it("no mobile control shrinks its minHeight below layout.touch (44 px)", () => {
    const root = join(__dirname, "../../../../mobile/src");
    const bad = sources(root)
      .filter((f) => /minHeight:\s*layout\.touch\s*-/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(root, ""));
    expect(bad).toEqual([]);
  });
});
