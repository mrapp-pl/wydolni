import { describe, expect, it } from "vitest";
import { pl } from "./pl";

const PREFIX = "Nie udało się skopiować";

/** Collect every "Nie udało się skopiować…" string (any depth). */
function collect(node: unknown, out: string[] = []): string[] {
  if (node && typeof node === "object") {
    for (const v of Object.values(node)) {
      if (typeof v === "string") {
        if (v.startsWith(PREFIX)) out.push(v);
      } else collect(v, out);
    }
  }
  return out;
}

describe("copy-failure messages (#1243)", () => {
  const all = collect(pl);
  it("finds the messages", () => expect(all.length).toBeGreaterThanOrEqual(8));
  it("end with a full stop and use no dash", () => {
    for (const s of all) {
      expect(s.endsWith(".")).toBe(true);
      expect(s).not.toMatch(/[—–]/);
    }
  });
});
