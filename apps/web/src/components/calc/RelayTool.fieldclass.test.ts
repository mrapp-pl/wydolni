import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("RelayTool share-link field (#1111)", () => {
  it("uses the shared field class (themed 3:1 border, 44 px) instead of an ad-hoc `border` without a colour", () => {
    const source = readFileSync(new URL("./RelayTool.tsx", import.meta.url), "utf8");
    const field = /<input\s[^>]*id="relay-link"[\s\S]*?\/>/.exec(source)?.[0] ?? "";
    expect(field).toContain("fieldClass");
    expect(field).not.toMatch(/\bborder\b(?!-)/);
  });
});
