import { describe, expect, it } from "vitest";
import { pl } from "./pl";

// The app writes percentages as "5%" (no space), so a range reads "25–35%" in one style everywhere.
function collect(node: unknown, path: string, out: string[]): void {
  if (typeof node === "string") {
    if (/\d[   ]%/.test(node)) out.push(path);
  } else if (typeof node === "object" && node !== null) {
    for (const [k, v] of Object.entries(node)) collect(v, `${path}.${k}`, out);
  }
}

describe("percent sign style", () => {
  it("has no space between a number and % in any message", () => {
    const offenders: string[] = [];
    collect(pl, "pl", offenders);
    expect(offenders).toEqual([]);
  });
  it("guard regex catches the spaced form", () => {
    const hits: string[] = [];
    collect({ a: "25–35 %" }, "x", hits);
    expect(hits).toEqual(["x.a"]);
  });
});
