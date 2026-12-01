import { Encoder, Profile, type Mesg } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { syntheticGpx, syntheticSamples } from "./activity-fixtures";
import { parseFit } from "./activity-fit";
import { decodeActivityText, decodeUtf8, detectActivityFile, parseActivityFile } from "./activity-import";
import { ActivityParseError } from "./activity-model";

const START = "2026-11-02T06:30:00.000Z";

function tinyFit(): Uint8Array {
  const encoder = new Encoder();
  const num = Profile.MesgNum as Record<string, number>;
  encoder.onMesg(num.FILE_ID!, { type: "activity", manufacturer: "development", product: 1, timeCreated: new Date(START) } as Mesg);
  for (let t = 0; t < 10; t++) {
    encoder.onMesg(num.RECORD!, { timestamp: new Date(Date.parse(START) + t * 1000), distance: t * 3, heartRate: 120 } as Mesg);
  }
  return encoder.close();
}

const code = (fn: () => unknown) => {
  try {
    fn();
    return "ok";
  } catch (error) {
    return error instanceof ActivityParseError ? error.code : String(error);
  }
};

describe("parseActivityFile", () => {
  it("rozpoznaje FIT po nagłówku, GPX po znaczniku (nazwa bez znaczenia)", () => {
    const gpx = new TextEncoder().encode(syntheticGpx(syntheticSamples([{ durationS: 60, speed: 3 }]), { startedAt: START, name: "Bieg nad Wisłą" }));
    expect(detectActivityFile("trening.bin", tinyFit())).toBe("fit");
    expect(detectActivityFile("export", gpx)).toBe("gpx");
    expect(parseActivityFile("x.gpx", gpx).title).toBe("Bieg nad Wisłą");
    expect(parseActivityFile("x.fit", tinyFit(), { parseFit }).samples).toHaveLength(10);
  });

  it("bez dekodera FIT (przeglądarka, telefon) odmawia kodem FIT_SERVER_ONLY", () => {
    expect(code(() => parseActivityFile("x.fit", tinyFit()))).toBe("FIT_SERVER_ONLY");
  });

  it("nieznany plik, pusty plik", () => {
    expect(code(() => parseActivityFile("zdjecie.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0, 1, 2, 3, 4, 5, 6, 7, 8])))).toBe("UNSUPPORTED");
    expect(code(() => parseActivityFile("a.gpx", new Uint8Array()))).toBe("EMPTY");
  });

  it("zapasowy dekoder UTF-8 (polskie znaki)", () => {
    const original = globalThis.TextDecoder;
    const bytes = new TextEncoder().encode("Zażółć gęślą jaźń 🏃");
    try {
      (globalThis as { TextDecoder?: unknown }).TextDecoder = undefined;
      expect(decodeUtf8(bytes)).toBe("Zażółć gęślą jaźń 🏃");
    } finally {
      globalThis.TextDecoder = original;
    }
  });
});

describe("pliki UTF-16 i UTF-8 z BOM", () => {
  const xml = syntheticGpx(syntheticSamples([{ durationS: 60, speed: 3 }]), { startedAt: START, name: "Bieg żółwia" });
  const utf16 = (littleEndian: boolean) => {
    const out = new Uint8Array(2 + xml.length * 2);
    out.set(littleEndian ? [0xff, 0xfe] : [0xfe, 0xff]);
    for (let i = 0; i < xml.length; i++) {
      const c = xml.charCodeAt(i);
      out[2 + i * 2] = littleEndian ? c & 0xff : c >> 8;
      out[3 + i * 2] = littleEndian ? c >> 8 : c & 0xff;
    }
    return out;
  };

  it("GPX w UTF-16 LE i BE jest rozpoznany i wczytany (także z obcą nazwą pliku)", () => {
    for (const le of [true, false]) {
      expect(detectActivityFile("export.dat", utf16(le))).toBe("gpx");
      expect(parseActivityFile("export.dat", utf16(le)).title).toBe("Bieg żółwia");
    }
  });

  it("GPX w UTF-8 z BOM", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(xml)]);
    expect(parseActivityFile("a.dat", bytes).title).toBe("Bieg żółwia");
  });

  it("urwany albo nieparzysty plik UTF-16 nie rzuca nieoczekiwanego wyjątku", () => {
    const cut = utf16(true).subarray(0, 41);
    expect(() => parseActivityFile("a.gpx", cut)).toThrow(/EMPTY|NOT_GPX|UNSUPPORTED|NO_TIME/);
  });
});

describe("decodeActivityText", () => {
  const enc = (t: string) => new TextEncoder().encode(t);

  it("UTF-8 bez BOM zwraca tekst bez zmian, z polskimi znakami", () => {
    expect(decodeActivityText(enc("Bieg żółwia ąęść"))).toBe("Bieg żółwia ąęść");
  });

  it("usuwa BOM UTF-8", () => {
    expect(decodeActivityText(new Uint8Array([0xef, 0xbb, 0xbf, ...enc("<gpx/>")]))).toBe("<gpx/>");
  });

  it("UTF-16 LE po BOM-ie (FF FE) i UTF-16 BE po BOM-ie (FE FF)", () => {
    const text = "<gpx>żółć</gpx>";
    const le = [0xff, 0xfe];
    const be = [0xfe, 0xff];
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      le.push(c & 0xff, c >> 8);
      be.push(c >> 8, c & 0xff);
    }
    expect(decodeActivityText(new Uint8Array(le))).toBe(text);
    expect(decodeActivityText(new Uint8Array(be))).toBe(text);
  });

  it("UTF-16 dłuższy niż jedna porcja (4096 jednostek) zachowuje całość", () => {
    const text = "a".repeat(9000);
    const bytes = [0xff, 0xfe];
    for (let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i), 0);
    expect(decodeActivityText(new Uint8Array(bytes))).toBe(text);
  });

  it("puste i jednobajtowe wejście nie rzuca", () => {
    expect(decodeActivityText(new Uint8Array(0))).toBe("");
    expect(decodeActivityText(new Uint8Array([0x41]))).toBe("A");
  });
});
