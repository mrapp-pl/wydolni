import { describe, expect, it } from "vitest";
import { parseActivityFile } from "./activity-import";

describe("import — archiwa", () => {
  it.each([
    ["trasa.gpx.gz", [0x1f, 0x8b, 0x08, 0x00]],
    ["eksport.zip", [0x50, 0x4b, 0x03, 0x04, 0x14]],
    ["trasa.gpx", [0x1f, 0x8b, 0x08, 0x00]],
  ])("%s → ARCHIVE", (name, bytes) => {
    expect(() => parseActivityFile(name, Uint8Array.from(bytes))).toThrow(expect.objectContaining({ code: "ARCHIVE" }));
  });
});
