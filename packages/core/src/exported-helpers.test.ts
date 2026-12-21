// Direct tests for exported helpers that were only exercised indirectly (or not at all).
import { describe, expect, it } from "vitest";
import { openTag } from "./activity-gpx";
import { ZipError, zipEntryRawData, type ZipEntry } from "./activity-zip";
import { calcExample, FEATURED_EXAMPLE_IDS, gelsExample, kmEffortExample, paceExample, predictExample, trainingPacesExample } from "./calc-examples";
import { normalizeText } from "./meal-line";
import { milePaceReverseRows, milePaceReverseTsv } from "./pace-table";
import { allRelatedRefs, relatedForGuide } from "./related-content";
import { sportKey } from "./sport-map";

describe("sportKey", () => {
  it("normalises platform names to table keys", () => {
    expect(sportKey("Functional Strength-Training")).toBe("functional_strength_training");
    expect(sportKey("eBiking")).toBe("e_biking");
    expect(sportKey("  Running ")).toBe("running");
    expect(sportKey("trail_running")).toBe("trail_running");
  });
});

describe("normalizeText", () => {
  it("lowercases and strips Polish diacritics including ł", () => {
    expect(normalizeText("Żółć Łosoś")).toBe("zolc losos");
    expect(normalizeText("Jajka")).toBe("jajka");
    expect(normalizeText("")).toBe("");
  });
});

describe("openTag", () => {
  it("returns the attribute range and the position after the tag", () => {
    const xml = '<a><trkpt lat="1" lon="2">x</trkpt>';
    const tag = openTag(xml, "trkpt");
    expect(tag).not.toBeNull();
    expect(xml.slice(tag!.attrsStart, tag!.attrsEnd).trim()).toBe('lat="1" lon="2"');
    expect(xml[tag!.next - 1]).toBe(">");
  });

  it("matches a namespace prefix and honours `from`", () => {
    const xml = '<gpx:pt a="1"/><gpx:pt a="2"/>';
    const second = openTag(xml, "pt", openTag(xml, "pt")!.next);
    expect(xml.slice(second!.attrsStart, second!.attrsEnd)).toContain('a="2"');
  });

  it("returns null when absent and runs to the end when '>' is missing", () => {
    expect(openTag("<a></a>", "trkpt")).toBeNull();
    const open = openTag('<trkpt lat="1"', "trkpt");
    expect(open?.attrsEnd).toBe('<trkpt lat="1"'.length);
    expect(open?.next).toBe('<trkpt lat="1"'.length);
  });
});

describe("zipEntryRawData", () => {
  function archive(payload: number[]): Uint8Array {
    const header = new Uint8Array(30);
    new DataView(header.buffer).setUint32(0, 0x04034b50, true);
    return Uint8Array.from([...header, ...payload]);
  }
  const entry = (over: Partial<ZipEntry> = {}): ZipEntry =>
    ({ name: "a.gpx", method: 0, encrypted: false, size: 3, compressedSize: 3, localHeaderOffset: 0, crc32: 0, ...over }) as ZipEntry;

  it("returns the stored bytes after the local header", () => {
    expect(Array.from(zipEntryRawData(archive([1, 2, 3]), entry()))).toEqual([1, 2, 3]);
  });

  it("rejects encrypted, unsupported-method, bomb, corrupt and truncated entries", () => {
    const bytes = archive([1, 2, 3]);
    const code = (e: ZipEntry, b = bytes) => {
      try {
        zipEntryRawData(b, e);
      } catch (err) {
        return err instanceof ZipError ? err.code : "other";
      }
      return "none";
    };
    expect(code(entry({ encrypted: true }))).toBe("ENCRYPTED");
    expect(code(entry({ method: 12 }))).toBe("METHOD");
    expect(code(entry({ size: 1e9, compressedSize: 1 }))).toBe("BOMB");
    expect(code(entry({ localHeaderOffset: 100 }))).toBe("CORRUPT");
    expect(code(entry({ compressedSize: 50, size: 50 }))).toBe("TRUNCATED");
  });
});

describe("calc-examples", () => {
  it("every example yields display text and calcExample agrees with the per-tool exports", () => {
    const direct = { pace: paceExample, predict: predictExample, trainingPaces: trainingPacesExample, kmEffort: kmEffortExample, gels: gelsExample };
    for (const id of FEATURED_EXAMPLE_IDS) {
      const value = direct[id]();
      expect(value, id).toBeTruthy();
      expect(calcExample(id), id).toBe(value);
    }
  });

  it("10 km in 50:00 is 5:00/km", () => {
    expect(paceExample()).toBe("5:00");
  });
});

describe("milePaceReverseTsv", () => {
  it("has the header plus one line per row, six tab-separated columns", () => {
    const headers = ["min/mi", "min/km", "km/h", "5 km", "10 km", "HM"] as const;
    const lines = milePaceReverseTsv(headers).split("\n");
    expect(lines[0]).toBe(headers.join("\t"));
    expect(lines).toHaveLength(milePaceReverseRows().length + 1);
    for (const line of lines) expect(line.split("\t")).toHaveLength(6);
  });
});

describe("relatedForGuide", () => {
  it("returns mapped references and an empty list for unknown guides", () => {
    expect(relatedForGuide("proba-czasowa-5-km").length).toBeGreaterThan(0);
    expect(relatedForGuide("no-such-guide")).toEqual([]);
  });

  it("every guide mapping is part of allRelatedRefs", () => {
    const all = new Set(allRelatedRefs().map((r) => `${r.kind}:${r.slug}`));
    for (const ref of relatedForGuide("fale-startowe-na-biegu")) expect(all.has(`${ref.kind}:${ref.slug}`)).toBe(true);
  });
});
