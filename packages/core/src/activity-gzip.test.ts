import { gunzipSync, gzipSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { gunzipActivity, gzipTrailer, isGzip, type Gunzip } from "./activity-gzip";

const gunzip: Gunzip = (data, maxBytes) => new Uint8Array(gunzipSync(data, { maxOutputLength: maxBytes + 1 }));
/** An inflater that ignores the gzip trailer and the cap (so the checks in `gunzipActivity` are what is tested). */
const lenient: Gunzip = (data) => new Uint8Array(inflateRawSync(data.subarray(10, data.length - 8)));
const text = (s: string) => new TextEncoder().encode(s);
const gz = (s: string | Uint8Array) => new Uint8Array(gzipSync(typeof s === "string" ? text(s) : s));

describe("gunzipActivity", () => {
  it("unpacks a .gpx.gz and checks the trailer", async () => {
    const xml = `<gpx>${"<trkpt/>".repeat(30)}</gpx>`;
    const packed = gz(xml);
    expect(isGzip(packed)).toBe(true);
    expect(gzipTrailer(packed).size).toBe(xml.length);
    expect(new TextDecoder().decode(await gunzipActivity(packed, gunzip))).toBe(xml);
  });

  it("refuses non-gzip input and a damaged trailer", async () => {
    expect(isGzip(text("<gpx/>"))).toBe(false);
    await expect(gunzipActivity(text("<gpx/> plain text"), gunzip)).rejects.toMatchObject({ code: "CORRUPT" });
    const packed = gz("hello hello hello");
    const badCrc = packed.slice();
    badCrc[badCrc.length - 8] = (badCrc[badCrc.length - 8] ?? 0) ^ 0xff;
    // whether or not the injected inflater checks the trailer itself, the result is CORRUPT
    await expect(gunzipActivity(badCrc, gunzip)).rejects.toMatchObject({ code: "CORRUPT" });
    await expect(gunzipActivity(badCrc, lenient)).rejects.toMatchObject({ code: "CORRUPT" });
  });

  it("applies the size and ratio limits to the decompressed size, declared or real", async () => {
    const big = gz(new Uint8Array(2000));
    await expect(gunzipActivity(big, gunzip, 1000)).rejects.toMatchObject({ code: "TOO_BIG" });
    const bomb = gz(new Uint8Array(1024 * 1024)); // ~1 KB packed: ratio far above 200
    await expect(gunzipActivity(bomb, gunzip)).rejects.toMatchObject({ code: "BOMB" });
    // a lying trailer (declares 10 bytes) does not get past the real-size checks
    const lying = bomb.slice();
    lying.set([10, 0, 0, 0], lying.length - 4);
    await expect(gunzipActivity(lying, lenient)).rejects.toMatchObject({ code: "BOMB" });
    await expect(gunzipActivity(lying, lenient, 64 * 1024)).rejects.toMatchObject({ code: "TOO_BIG" });
    await expect(gunzipActivity(lying, gunzip)).rejects.toBeInstanceOf(Error);
  });

  it("maps an inflater failure to CORRUPT", async () => {
    await expect(
      gunzipActivity(gz("abc"), () => {
        throw new Error("boom");
      }),
    ).rejects.toMatchObject({ code: "CORRUPT" });
  });
});
