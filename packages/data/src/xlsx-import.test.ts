import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parseCoachSheet } from "@wydolni/core";
import { cleanThreadedComment, readXlsx, readZipEntries } from "./xlsx-import";
import { crc32 } from "./xlsx";

// A small synthetic workbook built here (never a real person's file): deflated parts, shared strings, one comment.
function zip(files: Record<string, string>, deflate: boolean): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = enc.encode(text);
    const data = deflate ? new Uint8Array(deflateRawSync(raw)) : raw;
    const nameBytes = enc.encode(name);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, deflate ? 8 : 0, true);
    lv.setUint32(14, crc32(raw), true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    const cen = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, deflate ? 8 : 0, true);
    cv.setUint32(16, crc32(raw), true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cen.set(nameBytes, 46);
    parts.push(local, data);
    central.push(cen);
    offset += local.length + data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, central.length, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const p of all) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

const strings = ["Tydzień 1", "Trening A", "Ćwiczenie", "Powt.", "Serie", "RIR", "Tempo", "Przerwa", "Ciężar", "Komentarz", "hip thrust", "8+8", "rir2", "(30s)150s", "30kg", "AT&amp;T"];
const sharedXml = `<sst>${strings.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`;
const c = (ref: string, i: number) => `<c r="${ref}" t="s"><v>${i}</v></c>`;
const sheetXml = `<worksheet><sheetData>
<row r="1">${c("A1", 0)}</row>
<row r="2">${c("A2", 1)}</row>
<row r="3">${["A", "B", "C", "D", "E", "F", "G", "H"].map((l, i) => c(`${l}3`, 2 + i)).join("")}</row>
<row r="4">${c("A4", 10)}${c("B4", 11)}<c r="C4"><v>3</v></c>${c("D4", 12)}${c("F4", 13)}${c("G4", 14)}<c r="H4" t="inlineStr"><is><t>wideo https://example.com/x</t></is></c></row>
</sheetData></worksheet>`;
const commentsXml = `<comments><commentList><comment ref="G4"><text><r><t>maszyna zamiast sztangi</t></r></text></comment></commentList></comments>`;

const files = {
  "xl/workbook.xml": `<workbook><sheets><sheet name="Plan" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Type="x/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  "xl/sharedStrings.xml": sharedXml,
  "xl/worksheets/sheet1.xml": sheetXml,
  "xl/worksheets/_rels/sheet1.xml.rels": `<Relationships><Relationship Id="rId1" Type="x/comments" Target="../comments1.xml"/></Relationships>`,
  "xl/comments1.xml": commentsXml,
};

describe("readXlsx", () => {
  for (const deflate of [true, false]) {
    it(`reads cells and comments (${deflate ? "deflate" : "stored"})`, async () => {
      const [sheet] = await readXlsx(zip(files, deflate));
      expect(sheet?.name).toBe("Plan");
      expect(sheet?.grid[3]?.slice(0, 7)).toEqual(["hip thrust", "8+8", "3", "rir2", "", "(30s)150s", "30kg"]);
      expect(sheet?.comments.get("G4")).toBe("maszyna zamiast sztangi");
    });
  }

  it("feeds the coach sheet parser", async () => {
    const [sheet] = await readXlsx(zip(files, true));
    const draft = parseCoachSheet(sheet!.grid, sheet!.comments);
    expect(draft.sessions).toHaveLength(1);
    expect(draft.sessions[0]!.exercises[0]).toMatchObject({ exercise: "hip thrust", sets: 3, athleteNote: "maszyna zamiast sztangi", videoUrl: "https://example.com/x" });
  });

  it("reads whole numbers stored as `3.0` the way the sheet shows them", async () => {
    const xml = sheetXml
      .replace(`<c r="C4"><v>3</v></c>`, `<c r="C4" t="n"><v>3.0</v></c><c r="E4"><v>2011.0</v></c>`)
      .replace(`</is></c></row>`, `</is></c><c r="J4"><v>2.5</v></c></row>`);
    const [sheet] = await readXlsx(zip({ ...files, "xl/worksheets/sheet1.xml": xml }, true));
    expect(sheet?.grid[3]?.slice(2, 6)).toEqual(["3", "rir2", "2011", "(30s)150s"]);
    expect(sheet?.grid[3]?.[9]).toBe("2.5");
    const draft = parseCoachSheet(sheet!.grid, sheet!.comments);
    expect(draft.issues).toEqual([]);
    expect(draft.sessions[0]!.exercises[0]).toMatchObject({ sets: 3, tempo: "2011" });
  });

  it("keeps only what people wrote in an Excel threaded comment", () => {
    const legacy =
      "[Threaded comment]\n Your version of Excel allows you to read this threaded comment; however, any edits to it will get removed. Learn more: https://go.microsoft.com/fwlink/?linkid=870924\nComment:\n\t40kg\nReply:\n\tdobrze, zostań przy 40\n";
    expect(cleanThreadedComment(legacy)).toBe("40kg\ndobrze, zostań przy 40");
    expect(cleanThreadedComment("maszyna zamiast sztangi")).toBe("maszyna zamiast sztangi");
  });

  it("rejects a file that is not a workbook", async () => {
    await expect(readXlsx(new Uint8Array(40))).rejects.toThrow();
  });
});

describe("readZipEntries with a filter (Fitbit Takeout, #2106)", () => {
  const archive = (deflate: boolean) =>
    zip(
      {
        "Takeout/Fitbit/Global Export Data/sleep-2026-12-01.json": '[{"dateOfSleep":"2026-12-02","minutesAsleep":421,"mainSleep":true}]',
        "Takeout/Fitbit/Global Export Data/heart_rate-2026-12-01.json": "[]",
        "Takeout/Mail/All mail.mbox": "From x",
      },
      deflate,
    );

  it("extracts only the matching entries, stored or deflated", async () => {
    for (const deflate of [false, true]) {
      const out = await readZipEntries(archive(deflate), { match: (n) => /sleep-\d{4}-\d{2}-\d{2}\.json$/.test(n) });
      expect([...out.keys()]).toEqual(["Takeout/Fitbit/Global Export Data/sleep-2026-12-01.json"]);
      expect(out.values().next().value).toContain("minutesAsleep");
    }
  });

  it("keeps the workbook default and enforces the size limits", async () => {
    expect((await readZipEntries(archive(false))).size).toBe(0);
    await expect(readZipEntries(archive(false), { match: () => true, maxFileBytes: 10 })).rejects.toThrow();
    await expect(readZipEntries(archive(false), { match: () => true, maxTotalBytes: 20 })).rejects.toThrow();
  });
});
