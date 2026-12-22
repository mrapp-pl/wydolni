import { describe, expect, it } from "vitest";
import type { ZipEntry } from "./activity-zip";
import { STRAVA_TITLE_MAX, applyStravaMeta, findStravaActivitiesCsv, parseStravaActivitiesCsv, stravaFileKey, stravaSport } from "./strava-export";

// Shape of a real Strava `activities.csv` (synthetic values): repeated headers, quoted dates with commas,
// a description with a line break, a manual entry without a file.
const CSV = [
  'Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Max Heart Rate,Relative Effort,Commute,Activity Private Note,Activity Gear,Filename,Athlete Weight,Bike Weight,Elapsed Time,Moving Time,Distance',
  '1001,"Dec 1, 2026, 7:00:00 AM",Poranny bieg,Run,,3600,10.02,,,false,,,activities/1001.fit.gz,,,3600,3550,10020.5',
  '1002,"Dec 2, 2026, 6:30:00 PM","Interwały, 6×1 km",Run,"Rozgrzewka 2 km,\npotem 6×1 km",2700,9.5,,,false,,,activities/1002.gpx.gz,,,2700,2650,9500',
  '1003,"Dec 3, 2026, 5:00:00 PM",Rower do pracy,Ride,,1800,12,,,true,,,activities/1003.tcx,,,1800,1700,12000',
  '1004,"Dec 4, 2026, 9:00:00 AM",Siłownia,Weight Training,,3000,0,,,false,,,,,,3000,3000,0',
  '1005,"Dec 5, 2026, 9:00:00 AM","He said ""go""",Yoga,,3000,0,,,false,,,activities/1005.fit.gz,,,3000,3000,0',
].join("\r\n");

describe("parseStravaActivitiesCsv", () => {
  it("maps Filename → name and type, tolerating quoted commas, quotes and line breaks", () => {
    const map = parseStravaActivitiesCsv(CSV);
    expect([...map.keys()]).toEqual(["1001.fit", "1002.gpx", "1003.tcx", "1005.fit"]);
    expect(map.get("1001.fit")).toEqual({
      id: "1001",
      date: "Dec 1, 2026, 7:00:00 AM",
      name: "Poranny bieg",
      type: "Run",
      sport: "run",
      filename: "activities/1001.fit.gz",
    });
    expect(map.get("1002.gpx")?.name).toBe("Interwały, 6×1 km");
    expect(map.get("1003.tcx")?.sport).toBe("ride");
    expect(map.get("1005.fit")?.name).toBe('He said "go"');
    expect(map.get("1005.fit")?.sport).toBeNull();
  });

  it("reads a BOM, Polish headers and a semicolon-separated file", () => {
    const pl = "\uFEFFIdentyfikator aktywności;Data aktywności;Nazwa aktywności;Typ aktywności;Nazwa pliku\n7;1 gru 2026;Wybieganie;Bieg;activities/7.fit.gz\n";
    expect(parseStravaActivitiesCsv(pl).get("7.fit")).toMatchObject({ id: "7", name: "Wybieganie", sport: "run" });
  });

  it("finds the file column by its values when the header is in an unknown language", () => {
    const de = "Aktivitäts-ID,Name der Aktivität,Dateiname\n9,Lauf,activities/9.gpx\n10,Rad,activities/10.fit.gz\n";
    const map = parseStravaActivitiesCsv(de);
    expect([...map.keys()]).toEqual(["9.gpx", "10.fit"]);
    expect(map.get("9.gpx")?.name).toBeNull();
  });

  it("reads name and type by Strava's fixed column order when every header is in an unknown language", () => {
    const xx = [
      "活动 ID,活动日期,活动名称,活动类型,活动描述,已用时间,距离,文件名",
      '11,"2026年12月1日 07:00:00","Interwały, 6×1 km",Run,,3600,10,activities/11.fit.gz',
      "12,2026年12月2日 07:00:00,Siłownia,Weight Training,,3000,0,",
      "13,2026年12月3日 07:00:00,Spacer z psem,步行,,3000,4,activities/13.gpx.gz",
    ].join("\n");
    const map = parseStravaActivitiesCsv(xx);
    expect([...map.keys()]).toEqual(["11.fit", "13.gpx"]);
    expect(map.get("11.fit")).toMatchObject({ id: "11", name: "Interwały, 6×1 km", type: "Run", sport: "run" });
    // an unknown type name keeps the sport from the file
    expect(map.get("13.gpx")).toMatchObject({ id: "13", name: "Spacer z psem", sport: null });
  });

  it("does not guess columns when the rows do not look like Strava's layout", () => {
    const other = "A,B,C,D,E\nx1,2026,Notatka,Coś,activities/1.fit\n";
    expect(parseStravaActivitiesCsv(other).get("1.fit")).toMatchObject({ id: null, name: null, type: null });
  });

  it("returns nothing for an empty or unrelated file and cuts very long names", () => {
    expect(parseStravaActivitiesCsv("").size).toBe(0);
    expect(parseStravaActivitiesCsv("a,b\n1,2\n").size).toBe(0);
    const long = parseStravaActivitiesCsv(`Activity Name,Filename\n${"x".repeat(500)},activities/1.fit\n`);
    expect(long.get("1.fit")?.name).toHaveLength(STRAVA_TITLE_MAX);
  });
});

describe("Strava archive helpers", () => {
  const entry = (name: string): ZipEntry => ({ name, method: 0, compressedSize: 1, size: 1, crc32: 0, localHeaderOffset: 0, isDirectory: name.endsWith("/"), encrypted: false });

  it("finds activities.csv at the root or in the single top folder only", () => {
    expect(findStravaActivitiesCsv(["activities/1.fit.gz", "activities.csv"].map(entry))?.name).toBe("activities.csv");
    expect(findStravaActivitiesCsv(["export_1/activities.csv"].map(entry))?.name).toBe("export_1/activities.csv");
    expect(findStravaActivitiesCsv(["a/b/activities.csv", "__MACOSX/activities.csv", "activities.csv/"].map(entry))).toBeNull();
  });

  it("keys files by base name without .gz", () => {
    expect(stravaFileKey("export_1/activities/123.FIT.gz")).toBe("123.fit");
    expect(stravaFileKey("activities\\9.gpx")).toBe("9.gpx");
  });

  it("maps Strava types, English and Polish, and leaves unknown ones to the file", () => {
    expect(stravaSport("Trail Run")).toBe("trail_run");
    expect(stravaSport("Virtual Run")).toBe("treadmill");
    expect(stravaSport("E-Bike Ride")).toBe("ride");
    expect(stravaSport("Weight Training")).toBe("strength");
    expect(stravaSport("Wędrówka")).toBe("hike");
    expect(stravaSport("Pływanie")).toBe("swim");
    expect(stravaSport("Walking")).toBe("walk"); // shared table
    expect(stravaSport("Yoga")).toBeNull();
    expect(stravaSport("")).toBeNull();
    expect(stravaSport(null)).toBeNull();
  });

  it("applies the Strava name and type, but a plain Run keeps a precise run kind from the device", () => {
    const meta = { id: "1", date: null, name: "Bieg z psem", type: "Run", sport: "run" as const, filename: "activities/1.fit.gz" };
    expect(applyStravaMeta({ title: null, sport: "treadmill" as const, x: 1 }, meta)).toEqual({ title: "Bieg z psem", sport: "treadmill", x: 1 });
    expect(applyStravaMeta({ title: "Garmin", sport: "walk" as const }, meta)).toEqual({ title: "Bieg z psem", sport: "run" });
    expect(applyStravaMeta({ title: "Plik", sport: "run" as const }, { ...meta, name: null, sport: "ride" })).toEqual({ title: "Plik", sport: "ride" });
    expect(applyStravaMeta({ title: "Plik", sport: "run" as const }, { ...meta, sport: null })).toEqual({ title: "Bieg z psem", sport: "run" });
    const same = { title: "Plik", sport: "run" as const };
    expect(applyStravaMeta(same, null)).toBe(same);
  });
});
