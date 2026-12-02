import { describe, expect, it } from "vitest";
import { EMBED_DEFAULTS, heightMessage, parseEmbedParams } from "./embed-params";

describe("parseEmbedParams", () => {
  it("returns defaults when params are missing", () => {
    expect(parseEmbedParams(undefined)).toEqual(EMBED_DEFAULTS);
    expect(parseEmbedParams({})).toEqual(EMBED_DEFAULTS);
  });
  it("accepts whitelisted values", () => {
    expect(parseEmbedParams({ distance: "hm", theme: "dark" })).toEqual({ distance: "hm", theme: "dark" });
    expect(parseEmbedParams({ distance: "5k", theme: "light" })).toEqual({ distance: "5k", theme: "light" });
  });
  it("falls back for unknown and malicious values", () => {
    const evil = ['"><script>alert(1)</script>', "javascript:alert(1)", "red; background:url(x)", "../../etc", "10K", "", "__proto__"];
    for (const v of evil) expect(parseEmbedParams({ distance: v, theme: v })).toEqual(EMBED_DEFAULTS);
  });
  it("uses the first value of repeated params and ignores non-strings", () => {
    expect(parseEmbedParams({ distance: ["hm", "5k"], theme: ["dark"] })).toEqual({ distance: "hm", theme: "dark" });
    expect(parseEmbedParams({ distance: 5, theme: { a: 1 } })).toEqual(EMBED_DEFAULTS);
    expect(parseEmbedParams({ distance: [], theme: null })).toEqual(EMBED_DEFAULTS);
  });
});

describe("heightMessage", () => {
  it("posts only a rounded positive number", () => {
    expect(heightMessage(300.2)).toEqual({ type: "wydolni:height", height: 301 });
    expect(heightMessage(99999)).toEqual({ type: "wydolni:height", height: 5000 });
  });
  it("rejects non-finite or non-positive heights", () => {
    for (const h of [NaN, Infinity, 0, -5]) expect(heightMessage(h)).toBeNull();
  });
});
