import { describe, expect, it } from "vitest";
import { readTracks } from "./track-files";

const entry = {
  name: "Stadium",
  lapM: 400,
  surface: "synthetic",
  access: "public",
  lit: false,
  source: { label: "Official site", url: "https://www.example.pl/" },
  verifiedAt: null,
};

describe("readTracks", () => {
  it("reads valid files, derives the id from the path and skips invalid ones", () => {
    const files = { "../content/bieznie/poznan/bad.json": { ...entry, lapM: 1 }, "../content/bieznie/poznan/stadium.json": entry };
    expect(readTracks(files).map((t) => t.id)).toEqual(["poznan/stadium"]);
  });
  it("returns an empty list when there are no files", () => expect(readTracks({})).toEqual([]));
});
