import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

// Large system text (#1746): a number cut to one line with "…" is unreadable at 200% font scale. Numeric `AppText`
// that is limited to one line must shrink to fit instead of truncating; free text may wrap (numberOfLines >= 2).
const TAG = /<AppText\b[^>]*?>/g;

describe("mobile large text (#1746)", () => {
  it("one-line numeric AppText also sets adjustsFontSizeToFit", () => {
    const root = join(__dirname, "../../../../mobile/src");
    const bad: string[] = [];
    for (const file of sources(root, { tsxOnly: true })) {
      for (const [tag] of readFileSync(file, "utf8").matchAll(TAG)) {
        const numeric = /variant=\{?["']?[^"'}\s]*number/i.test(tag) || /variant=\{header \? "caption" : "number"\}/.test(tag);
        const oneLine = /numberOfLines=\{(1|header \? undefined : 1)\}/.test(tag);
        if (numeric && oneLine && !tag.includes("adjustsFontSizeToFit")) bad.push(`${file.replace(root, "")}: ${tag.slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("the scan sees the numeric one-line cells it is meant to guard", () => {
    const text = readFileSync(join(__dirname, "../../../../mobile/src/components/journal/ActivityDetailScreen.tsx"), "utf8");
    expect(text).toContain("adjustsFontSizeToFit={!header}");
  });
});
