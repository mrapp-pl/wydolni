import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { extractZipEntry, listZipEntries } from "./activity-zip";
import { writeZip } from "./zip-store";

const at = new Date("2026-12-07T08:30:10Z");
const enc = (s: string) => new TextEncoder().encode(s);

describe("writeZip", () => {
  it("round-trips through the reader, keeping order, sizes and CRCs", async () => {
    const zip = writeZip([{ name: "a.fit", bytes: enc("hello") }, { name: "b.fit", bytes: new Uint8Array([0, 1, 2, 255]) }], { modified: at });
    const entries = listZipEntries(zip);
    expect(entries.map((e) => e.name)).toEqual(["a.fit", "b.fit"]);
    expect(entries.map((e) => [e.method, e.size])).toEqual([[0, 5], [0, 4]]);
    const inflate = (d: Uint8Array) => new Uint8Array(inflateRawSync(d));
    expect(new TextDecoder().decode(await extractZipEntry(zip, entries[0]!, inflate))).toBe("hello");
    expect([...(await extractZipEntry(zip, entries[1]!, inflate))]).toEqual([0, 1, 2, 255]);
  });

  it("handles an empty archive and is deterministic", () => {
    expect(listZipEntries(writeZip([], { modified: at }))).toEqual([]);
    const files = [{ name: "x.fit", bytes: enc("x") }];
    expect(writeZip(files, { modified: at })).toEqual(writeZip(files, { modified: at }));
  });
});
