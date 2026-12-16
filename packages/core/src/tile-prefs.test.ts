import { describe, expect, it } from "vitest";
import { applyTilePrefs, HIDEABLE_TILES, normalizeHiddenTiles, parseHiddenTiles, setTileHidden } from "./tile-prefs";

const tiles = ["weekKm", "streak", "race", "kcal", "weight", "sleep", "steps"].map((key) => ({ key }));

describe("applyTilePrefs", () => {
  it("shows everything by default", () => {
    expect(applyTilePrefs(tiles, [])).toEqual(tiles);
  });
  it("hides chosen tiles and keeps the order", () => {
    expect(applyTilePrefs(tiles, ["steps", "kcal"]).map((t) => t.key)).toEqual(["weekKm", "streak", "race", "weight", "sleep"]);
  });
  it("never hides the plan tiles, even when the stored value asks for it", () => {
    expect(applyTilePrefs(tiles, ["weekKm", "race"]).map((t) => t.key)).toEqual(tiles.map((t) => t.key));
  });
  it("ignores unknown ids", () => {
    expect(applyTilePrefs(tiles, ["nope", "sleep"]).map((t) => t.key)).not.toContain("sleep");
    expect(applyTilePrefs(tiles, ["nope"])).toHaveLength(tiles.length);
  });
});

describe("normalizeHiddenTiles / parseHiddenTiles", () => {
  it("drops junk, duplicates and non-arrays", () => {
    expect(normalizeHiddenTiles(["sleep", "sleep", 3, null, "weekKm", "streak"])).toEqual(["streak", "sleep"]);
    expect(normalizeHiddenTiles("sleep")).toEqual([]);
    expect(normalizeHiddenTiles(null)).toEqual([]);
  });
  it("falls back to the default on empty or broken storage", () => {
    expect(parseHiddenTiles(null)).toEqual([]);
    expect(parseHiddenTiles("")).toEqual([]);
    expect(parseHiddenTiles("{not json")).toEqual([]);
    expect(parseHiddenTiles('["kcal"]')).toEqual(["kcal"]);
  });
});

describe("setTileHidden", () => {
  it("adds and removes in a fixed order, and resets to the default", () => {
    let list = setTileHidden([], "steps", true);
    list = setTileHidden(list, "streak", true);
    expect(list).toEqual(["streak", "steps"]);
    list = setTileHidden(list, "steps", false);
    list = setTileHidden(list, "streak", false);
    expect(list).toEqual([]);
  });
  it("lists only non-plan tiles as hideable", () => {
    expect(HIDEABLE_TILES).not.toContain("weekKm");
    expect(HIDEABLE_TILES).not.toContain("race");
  });
});
