import { describe, expect, it } from "vitest";
import { pl } from "./pl";

// UI copy must not address the reader with masculine-only past forms ("otwierałeś", "przebiegłeś").
// Neutral wording (impersonal or "Twój/Twoje") works for every reader.
function collect(node: unknown, path: string, out: string[]): void {
  if (typeof node === "string") {
    if (/\p{L}+(?:łeś|leś)(?![\p{L}])/iu.test(node.replace(/jesteś|właśnie/gi, ""))) out.push(path);
  } else if (typeof node === "object" && node !== null) {
    for (const [k, v] of Object.entries(node)) collect(v, `${path}.${k}`, out);
  }
}

describe("gender-neutral Polish copy", () => {
  it("has no masculine-only 2nd-person past forms in pl messages", () => {
    const hits: string[] = [];
    collect(pl, "pl", hits);
    expect(hits).toEqual([]);
  });
});
