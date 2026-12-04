import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    const dir = mkdtempSync(join(tmpdir(), "tracks-"));
    mkdirSync(join(dir, "poznan"));
    writeFileSync(join(dir, "poznan", "stadium.json"), JSON.stringify(entry));
    writeFileSync(join(dir, "poznan", "bad.json"), JSON.stringify({ ...entry, lapM: 1 }));
    writeFileSync(join(dir, "poznan", "broken.json"), "{");
    expect(readTracks(dir).map((t) => t.id)).toEqual(["poznan/stadium"]);
  });
  it("returns an empty list for a missing folder", () => expect(readTracks(join(tmpdir(), "no-such-tracks-dir"))).toEqual([]));
  it("every committed content file is valid", () => {
    // readTracks skips invalid files silently, so compare with the raw file count.
    
    const root = join(__dirname, "../../../../content/bieznie");
    let files = 0;
    for (const d of readdirSync(root, { withFileTypes: true })) if (d.isDirectory()) files += readdirSync(join(root, d.name)).filter((n) => n.endsWith(".json")).length;
    expect(readTracks(root)).toHaveLength(files);
  });
});
