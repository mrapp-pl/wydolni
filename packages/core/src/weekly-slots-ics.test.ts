import { describe, expect, it } from "vitest";
import { weeklySlotsToIcs } from "./weekly-slots-ics";

const NOW = new Date("2026-03-01T10:00:00Z");
const ok = (r: ReturnType<typeof weeklySlotsToIcs>) => {
  if (!r.ok) throw new Error(`oczekiwano ok, jest ${r.issue}`);
  return r;
};

describe("weeklySlotsToIcs", () => {
  it("jeden termin: RRULE co tydzień, strefa Warszawy, pierwszy pasujący dzień", () => {
    // 2026-03-01 to niedziela; wtorek = 03-03
    const r = ok(weeklySlotsToIcs([{ weekday: 2, time: "18:00", label: "Spokojny bieg" }], { from: "2026-03-01", weeks: 8 }, NOW));
    expect(r.ics).toContain("DTSTART;TZID=Europe/Warsaw:20260303T180000");
    expect(r.ics).toContain("DTEND;TZID=Europe/Warsaw:20260303T190000");
    expect(r.ics).toContain("RRULE:FREQ=WEEKLY;COUNT=8");
    expect(r.ics).toContain("SUMMARY:Spokojny bieg");
    expect(r.ics).toContain("BEGIN:VTIMEZONE");
    expect(r.eventCount).toBe(1);
  });

  it("dzień startu pasuje do terminu → zaczyna tego samego dnia (przez zmianę czasu w marcu)", () => {
    const r = ok(weeklySlotsToIcs([{ weekday: 7, time: "07:30" }], { from: "2026-03-22", weeks: 10 }, NOW));
    expect(r.firstDates).toEqual(["2026-03-22"]);
    expect(r.ics).toContain("DTSTART;TZID=Europe/Warsaw:20260322T073000");
  });

  it("kilka terminów: posortowane, różne UID, domyślny opis i czas", () => {
    const r = ok(
      weeklySlotsToIcs(
        [
          { weekday: 4, time: "18:00", durationMin: 45 },
          { weekday: 2, time: "18:00" },
        ],
        { from: "2026-03-01", weeks: 4 },
        NOW,
      ),
    );
    expect(r.firstDates).toEqual(["2026-03-03", "2026-03-05"]);
    const uids = [...r.ics.matchAll(/UID:(.+)\r\n/g)].map((m) => m[1]);
    expect(new Set(uids).size).toBe(2);
    expect(r.ics).toContain("SUMMARY:Bieg");
    expect(r.ics).toContain("DTEND;TZID=Europe/Warsaw:20260305T184500");
  });

  it("etykieta ze znakami specjalnymi jest zabezpieczona", () => {
    const r = ok(weeklySlotsToIcs([{ weekday: 1, time: "06:00", label: "Interwały, 5; łatwo" }], { from: "2026-03-01", weeks: 2 }, NOW));
    expect(r.ics).toContain("SUMMARY:Interwały\\, 5\\; łatwo");
  });

  it("stały UID: ponowny eksport nie dubluje wpisów", () => {
    const a = ok(weeklySlotsToIcs([{ weekday: 3, time: "19:00" }], { from: "2026-03-01", weeks: 4 }, NOW));
    const b = ok(weeklySlotsToIcs([{ weekday: 3, time: "19:00" }], { from: "2026-03-10", weeks: 6 }, new Date("2026-03-10T00:00:00Z")));
    const uid = (s: string) => /UID:(.+)\r\n/.exec(s)?.[1];
    expect(uid(a.ics)).toBe(uid(b.ics));
  });

  it("odrzuca błędne dane", () => {
    const s = [{ weekday: 2, time: "18:00" }];
    expect(weeklySlotsToIcs([], { from: "2026-03-01", weeks: 4 }, NOW)).toEqual({ ok: false, issue: "no_slots" });
    expect(weeklySlotsToIcs(s, { from: "01-03-2026", weeks: 4 }, NOW)).toEqual({ ok: false, issue: "bad_date" });
    expect(weeklySlotsToIcs(s, { from: "2026-03-01", weeks: 0 }, NOW)).toEqual({ ok: false, issue: "weeks" });
    expect(weeklySlotsToIcs(s, { from: "2026-03-01", weeks: 53 }, NOW)).toEqual({ ok: false, issue: "weeks" });
    expect(weeklySlotsToIcs(s, { from: "2026-03-01", weeks: 2.5 }, NOW)).toEqual({ ok: false, issue: "weeks" });
    expect(weeklySlotsToIcs([{ weekday: 8, time: "18:00" }], { from: "2026-03-01", weeks: 4 }, NOW)).toEqual({ ok: false, issue: "weekday" });
    expect(weeklySlotsToIcs([{ weekday: 2, time: "25:00" }], { from: "2026-03-01", weeks: 4 }, NOW)).toEqual({ ok: false, issue: "time" });
    expect(weeklySlotsToIcs([...s, ...s], { from: "2026-03-01", weeks: 4 }, NOW)).toEqual({ ok: false, issue: "duplicate" });
    const many = Array.from({ length: 8 }, (_, i) => ({ weekday: (i % 7) + 1, time: "18:00" }));
    expect(weeklySlotsToIcs(many, { from: "2026-03-01", weeks: 4 }, NOW)).toEqual({ ok: false, issue: "too_many" });
  });

  it("opcjonalna notatka (plan B) trafia do opisu każdego terminu, z ucieczką znaków", () => {
    const r = ok(
      weeklySlotsToIcs([{ weekday: 2, time: "18:00" }, { weekday: 4, time: "18:00" }], { from: "2026-03-01", weeks: 4, note: "Gdy pada, brak siły: 20 min marszu" }, NOW),
    );
    expect(r.ics.match(/DESCRIPTION:Stały termin z Wydolni\.\\nGdy pada\\, brak siły: 20 min marszu/g)).toHaveLength(2);
    const plain = ok(weeklySlotsToIcs([{ weekday: 2, time: "18:00" }], { from: "2026-03-01", weeks: 4 }, NOW));
    expect(plain.ics).toContain("DESCRIPTION:Stały termin z Wydolni.");
    expect(plain.ics).not.toContain("marszu");
  });
});
