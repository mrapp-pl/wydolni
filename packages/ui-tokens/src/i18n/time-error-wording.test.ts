import { describe, expect, it } from "vitest";
import { pl } from "./pl";

const TIME_OF_DAY_ERROR = "Wpisz godzinę w formacie GG:MM, np. 18:00.";

// Every message that tells the user their time of day is invalid must read the same.
function collect(node: unknown, path: string, out: Record<string, string>): void {
  if (typeof node === "string") {
    if (/godzinę w formacie/.test(node)) out[path] = node;
  } else if (typeof node === "object" && node !== null) {
    for (const [k, v] of Object.entries(node)) collect(v, `${path}.${k}`, out);
  }
}

describe("time-of-day error wording", () => {
  it("uses one sentence everywhere", () => {
    const found: Record<string, string> = {};
    collect(pl, "pl", found);
    expect(Object.keys(found).length).toBeGreaterThanOrEqual(10);
    for (const [path, text] of Object.entries(found)) expect(text, path).toBe(TIME_OF_DAY_ERROR);
  });
});
