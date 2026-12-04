import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The journal formatting file lives in web and mobile (the i18n layer cannot move into core).
// This guard keeps the two copies identical apart from the header comment (issue #235).
const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const body = (src: string) => src.split("\n").filter((l) => !l.startsWith("//")).join("\n");

describe("journal format.ts parity", () => {
  it("web and mobile copies have the same code", () => {
    const web = read("./format.ts");
    const mobile = read("../../../../mobile/src/components/journal/format.ts");
    expect(body(mobile)).toBe(body(web));
  });
});
