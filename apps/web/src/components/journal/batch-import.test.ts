import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { crc32 } from "@wydolni/core/activity-zip";
import { expandInputs, zipErrorCode } from "./batch-import";
import { ZipError } from "@wydolni/core/activity-zip";

import { inflateRawSync } from "node:zlib";
const inflate = (data: Uint8Array) => new Uint8Array(inflateRawSync(data));

function zip(entries: { name: string; data: Uint8Array; deflate?: boolean }[]): Uint8Array {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const body = e.deflate ? deflateRawSync(e.data) : Buffer.from(e.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(e.deflate ? 8 : 0, 8);
    local.writeUInt32LE(crc32(e.data), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, body);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(e.deflate ? 8 : 0, 10);
    cd.writeUInt32LE(crc32(e.data), 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(e.data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += 30 + name.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cdBuf, end]));
}

const text = (s: string) => new TextEncoder().encode(s);

describe("expandInputs", () => {
  it("keeps plain files and unpacks a ZIP with a nested ZIP, skipping other files", async () => {
    const inner = zip([{ name: "b.fit", data: text("fit-b"), deflate: true }]);
    const outer = zip([
      { name: "DI_CONNECT/a.gpx", data: text("<gpx/>"), deflate: true },
      { name: "readme.txt", data: text("hi") },
      { name: "nested/inner.zip", data: inner },
    ]);
    const out = await expandInputs(
      [
        { name: "run.tcx", bytes: text("<tcx/>") },
        { name: "export.zip", bytes: outer },
      ],
      inflate,
    );
    expect(out.failures).toEqual([]);
    expect(out.files.map((f) => f.name)).toEqual(["run.tcx", "export.zip/DI_CONNECT/a.gpx", "export.zip/nested/inner.zip/b.fit"]);
    expect(new TextDecoder().decode(out.files[2]!.bytes)).toBe("fit-b");
  });

  it("reports a broken archive as a failure instead of throwing", async () => {
    const out = await expandInputs([{ name: "bad.zip", bytes: new Uint8Array([0x50, 0x4b, 1, 2, 3, 4, 5]) }], inflate);
    expect(out.files).toEqual([]);
    expect(out.failures).toEqual([{ name: "bad.zip", code: "CORRUPT" }]);
  });

  it("maps zip error codes to user-facing codes", () => {
    expect(zipErrorCode(new ZipError("ENCRYPTED"))).toBe("ZIP_UNSUPPORTED");
    expect(zipErrorCode(new ZipError("TOO_BIG"))).toBe("TOO_BIG");
    expect(zipErrorCode(new Error("x"))).toBe("CORRUPT");
  });
});
