import { describe, expect, it } from "vitest";
import { buildFeed, buildICalendar, escapeText, foldLine } from "./ical";

const now = new Date("2026-11-02T10:15:30.123Z");

/** Linie po rozwinięciu zawijania (RFC 5545 § 3.1). */
const unfold = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n");

describe("buildICalendar", () => {
  it("start z godziną: strefa Europe/Warsaw, stały UID, CRLF, VTIMEZONE", () => {
    const ics = buildICalendar(
      [{ uid: "race-abc", summary: "Półmaraton Warszawski, 21,1 km", date: "2027-03-28", startTime: "09:00", durationMin: 95, location: "Warszawa" }],
      { now, name: "Wydolni — starty" },
    );
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
    const lines = unfold(ics);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("BEGIN:VTIMEZONE");
    expect(lines).toContain("TZID:Europe/Warsaw");
    expect(lines).toContain("UID:race-abc@wydolni.app");
    expect(lines).toContain("DTSTAMP:20261102T101530Z");
    // 28.03.2027 to dzień zmiany czasu — lokalny zapis z TZID, bez przeliczania na UTC
    expect(lines).toContain("DTSTART;TZID=Europe/Warsaw:20270328T090000");
    expect(lines).toContain("DTEND;TZID=Europe/Warsaw:20270328T103500");
    expect(lines).toContain("SUMMARY:Półmaraton Warszawski\\, 21\\,1 km");
    expect(lines).toContain("X-WR-CALNAME:Wydolni — starty");
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
  });

  it("dzień planu bez godziny: wydarzenie całodniowe, bez VTIMEZONE", () => {
    const ics = buildICalendar([{ uid: "plan-1", summary: "P4 5×2 km", date: "2026-12-31", description: "Rozgrzewka 2 km;\nschłodzenie" }], { now });
    const lines = unfold(ics);
    expect(lines).not.toContain("BEGIN:VTIMEZONE");
    expect(lines).toContain("DTSTART;VALUE=DATE:20261231");
    expect(lines).toContain("DTEND;VALUE=DATE:20270101");
    expect(lines).toContain("DESCRIPTION:Rozgrzewka 2 km\\;\\nschłodzenie");
  });

  it("ten sam rekord = ten sam UID przy kolejnym eksporcie", () => {
    const a = buildICalendar([{ uid: "race-x", summary: "A", date: "2027-01-01" }], { now });
    const b = buildICalendar([{ uid: "race-x", summary: "A (zmiana)", date: "2027-01-02" }], { now: new Date("2027-01-01T00:00:00Z") });
    const uid = (s: string) => unfold(s).find((l) => l.startsWith("UID:"));
    expect(uid(a)).toBe(uid(b));
  });

  it("start tuż przed północą przechodzi na kolejny dzień", () => {
    const lines = unfold(buildICalendar([{ uid: "r", summary: "Nocny", date: "2027-06-05", startTime: "23:30", durationMin: 60 }], { now }));
    expect(lines).toContain("DTEND;TZID=Europe/Warsaw:20270606T003000");
  });
});

describe("tekst i zawijanie", () => {
  it("escapeText", () => {
    expect(escapeText("a\\b;c,d\ne")).toBe("a\\\\b\\;c\\,d\\ne");
  });

  it("zawija po 75 oktetach, nie rozcina polskich znaków", () => {
    const line = "DESCRIPTION:" + "żółć ".repeat(30);
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    const bytes = (s: string) => new TextEncoder().encode(s).length;
    for (const p of parts) expect(bytes(p)).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });
});

describe("control character sanitising", () => {
  const find = (ics: string, prefix: string) => unfold(ics).find((l) => l.startsWith(prefix));
  const build = (e: Partial<Parameters<typeof buildICalendar>[0][number]>) =>
    buildICalendar([{ uid: "x", summary: "S", date: "2027-03-28", ...e }], { now });

  it("escapes a lone CR in text instead of passing it through", () => {
    expect(escapeText("a\rb")).toBe("a\\nb");
    expect(escapeText("a\r\nb")).toBe("a\\nb");
    expect(escapeText("a\nb")).toBe("a\\nb");
  });
  it("strips other control characters from text", () => {
    expect(escapeText("a\u0000b\u0007c\td")).toBe("abcd");
  });
  it("leaves no stray CR or control character inside any line", () => {
    const ics = build({ summary: "Bieg\rX-INJECT:1", description: "d\u0001e", location: "l\r\nm" });
    for (const line of ics.split("\r\n")) expect(line).not.toMatch(/[\u0000-\u001F\u007F]/);
  });
  it("sanitises uid and url", () => {
    const ics = build({ uid: "a\nb\rBEGIN:VEVENT", url: "https://wydolni.app/x\r\nATTENDEE:evil" });
    expect(find(ics, "UID:")).toBe("UID:abBEGIN:VEVENT@wydolni.app");
    expect(find(ics, "URL:")).toBe("URL:https://wydolni.app/xATTENDEE:evil");
    expect(unfold(ics).filter((l) => l.startsWith("ATTENDEE"))).toHaveLength(0);
  });
});

describe("bad numeric input never throws", () => {
  const good = { uid: "ok", summary: "Good", date: "2027-03-28", startTime: "09:00", durationMin: 95, weeklyCount: 4 };
  const bad = (over: Record<string, unknown>) => ({ uid: "bad", summary: "Bad", date: "2027-03-28", startTime: "09:00", ...over });

  it.each([Infinity, -Infinity, NaN, -5, 0, 1e9])("durationMin %s gives a valid event", (durationMin) => {
    const ics = buildICalendar([bad({ durationMin }), good], { now });
    const lines = unfold(ics);
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(2);
    expect(lines).toContain("DTEND;TZID=Europe/Warsaw:20270328T103500"); // other event intact
    const ends = lines.filter((l) => l.startsWith("DTEND;TZID="));
    expect(ends[0]).toMatch(/^DTEND;TZID=Europe\/Warsaw:20270(328|329)T\d{6}$/);
  });

  it("clamps durationMin to 24 h", () => {
    const lines = unfold(buildICalendar([bad({ durationMin: 1e9 })], { now }));
    expect(lines).toContain("DTEND;TZID=Europe/Warsaw:20270329T090000");
  });

  it.each([Infinity, NaN, -3, 0, 1])("weeklyCount %s emits no RRULE", (weeklyCount) => {
    expect(buildICalendar([bad({ weeklyCount })], { now })).not.toContain("RRULE:FREQ=WEEKLY");
  });

  it("clamps weeklyCount to 520", () => {
    expect(unfold(buildICalendar([bad({ weeklyCount: 1e9 })], { now }))).toContain("RRULE:FREQ=WEEKLY;COUNT=520");
  });

  it("feed: non-finite sequence becomes 0", () => {
    const lines = unfold(buildFeed([bad({ sequence: Infinity }), bad({ uid: "b2", sequence: NaN })], { name: "x" }));
    expect(lines.filter((l) => l === "SEQUENCE:0")).toHaveLength(2);
  });

  it("normal input is unchanged", () => {
    const lines = unfold(buildICalendar([good], { now }));
    expect(lines).toContain("RRULE:FREQ=WEEKLY;COUNT=4");
    expect(lines).toContain("DTEND;TZID=Europe/Warsaw:20270328T103500");
  });
});
