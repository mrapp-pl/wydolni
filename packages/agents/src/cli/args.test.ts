import { describe, expect, it } from "vitest";
import { parseArgs, str } from "./args";

describe("parseArgs", () => {
  it("parses --key value, --key=value, bare flags and positionals", () => {
    const { flags, positional } = parseArgs(["a", "--out", "x.json", "--dry", "--n=3", "b"]);
    expect(flags).toEqual({ out: "x.json", dry: true, n: "3" });
    expect(positional).toEqual(["a", "b"]);
  });

  it("treats a following --flag as a new flag, not a value", () => {
    expect(parseArgs(["--a", "--b"]).flags).toEqual({ a: true, b: true });
  });

  it("skips a lone -- separator", () => {
    expect(parseArgs(["--", "x"])).toEqual({ flags: {}, positional: ["x"] });
  });

  it("keeps '=' inside an inline value (URLs with query strings)", () => {
    expect(parseArgs(["--url=https://e.pl/?a=b&c=d"]).flags.url).toBe("https://e.pl/?a=b&c=d");
  });

  it("keeps an empty inline value as an empty string", () => {
    expect(parseArgs(["--x="]).flags.x).toBe("");
  });
});

describe("str", () => {
  it("returns only string values", () => {
    expect(str("a")).toBe("a");
    expect(str(true)).toBeUndefined();
    expect(str(undefined)).toBeUndefined();
  });
});
