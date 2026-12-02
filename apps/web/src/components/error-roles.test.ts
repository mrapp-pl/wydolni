import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Errors must be announced assertively (role="alert"); role="status" is for success and progress messages.
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return tsxFiles(full);
    return /\.tsx$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

/** Opening tags (single line or multi-line) that carry both an error colour and role="status". */
function errorStatusTags(text: string): string[] {
  return (text.match(/<[a-zA-Z][^<>]*>/g) ?? []).filter((tag) => /\btext-bad\b/.test(tag) && /role="status"/.test(tag));
}

describe("error messages use role=alert", () => {
  it("no element combines text-bad with role=status", () => {
    const offenders = tsxFiles(join(__dirname, "..")).filter((f) => errorStatusTags(readFileSync(f, "utf8")).length > 0);
    expect(offenders).toEqual([]);
  });

  it("the detector catches the bad pattern", () => {
    expect(errorStatusTags('<p className="text-sm text-bad" role="status">x</p>')).toHaveLength(1);
    expect(errorStatusTags('<p className="text-sm text-bad" role="alert">x</p>')).toHaveLength(0);
  });
});
