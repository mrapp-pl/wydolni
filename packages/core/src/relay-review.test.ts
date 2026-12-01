import { describe, expect, it } from "vitest";
import {
  decodeRelayState,
  encodeRelayState,
  isRelayIssue,
  relayLegLabel,
  relayPlan,
  RELAY_MAX_KM,
  RELAY_MAX_LEGS,
  RELAY_MAX_PACE_S,
  RELAY_MIN_KM,
  RELAY_MIN_PACE_S,
} from "./relay";

const plan = (...args: Parameters<typeof relayPlan>) => {
  const r = relayPlan(...args);
  if (isRelayIssue(r)) throw new Error(`oczekiwano planu, jest ${r.issue}`);
  return r;
};

// Przegląd #1061: brzegi zakresów, północ, 24:00, zaokrąglenia i round-trip stanu w adresie.
describe("relayPlan (przegląd #1061)", () => {
  const leg = { distanceKm: 5, paceSPerKm: 300 };

  it("dokładnie RELAY_MAX_LEGS zmian jest dozwolone", () => {
    expect(isRelayIssue(relayPlan(Array.from({ length: RELAY_MAX_LEGS }, () => leg)))).toBe(false);
  });
  it("krańce dystansu i tempa włączone, tuż za nimi odrzucone", () => {
    expect(isRelayIssue(relayPlan([{ distanceKm: RELAY_MIN_KM, paceSPerKm: RELAY_MIN_PACE_S }]))).toBe(false);
    expect(isRelayIssue(relayPlan([{ distanceKm: RELAY_MAX_KM, paceSPerKm: RELAY_MAX_PACE_S }]))).toBe(false);
    expect(relayPlan([{ distanceKm: RELAY_MIN_KM - 0.001, paceSPerKm: 300 }])).toEqual({ issue: "distance" });
    expect(relayPlan([{ distanceKm: RELAY_MAX_KM + 0.001, paceSPerKm: 300 }])).toEqual({ issue: "distance" });
    expect(relayPlan([{ distanceKm: 5, paceSPerKm: RELAY_MIN_PACE_S - 1 }])).toEqual({ issue: "pace" });
    expect(relayPlan([{ distanceKm: 5, paceSPerKm: RELAY_MAX_PACE_S + 1 }])).toEqual({ issue: "pace" });
  });
  it("błędna zmiana w środku listy odrzuca cały plan; dystans ma pierwszeństwo przed tempem", () => {
    expect(relayPlan([leg, { distanceKm: 0, paceSPerKm: 10 }, leg])).toEqual({ issue: "distance" });
    expect(relayPlan([leg, leg, { distanceKm: 5, paceSPerKm: 10 }])).toEqual({ issue: "pace" });
  });
  it("godzina startu: 24:00, 23:60, śmieci → start_time; 00:00 i 23:59 OK", () => {
    for (const bad of ["24:00", "23:60", "abc", "9", "-1:00"]) expect(relayPlan([leg], bad), bad).toEqual({ issue: "start_time" });
    expect(isRelayIssue(relayPlan([leg], "00:00"))).toBe(false);
    expect(isRelayIssue(relayPlan([leg], "23:59"))).toBe(false);
  });
  it("start null/undefined/pusty traktowany jak brak", () => {
    for (const s of [null, undefined, ""]) expect(plan([leg], s).legs[0]!.startClock).toBeNull();
  });
  it("dokładnie o północy: koniec zmiany 00:00:00 z przesunięciem dnia 1", () => {
    const r = plan([{ distanceKm: 10, paceSPerKm: 360 }], "23:00");
    expect(r.legs[0]!.endClock).toBe("00:00:00");
    expect(r.legs[0]!.endDayOffset).toBe(1);
  });
  it("plan dłuższy niż 24 h: przesunięcie dnia rośnie, start następnej zmiany = koniec poprzedniej", () => {
    const longLeg = { distanceKm: 50, paceSPerKm: 1200 }; // 60000 s
    const r = plan([longLeg, longLeg, longLeg], "12:00");
    expect(r.legs[1]!.startClock).toBe(r.legs[0]!.endClock);
    expect(r.legs[2]!.endDayOffset).toBe(2);
    expect(r.totalSeconds).toBe(180000);
  });
  it("bez startu endDayOffset = 0, godziny null, index od 1", () => {
    expect(plan([leg]).legs[0]).toMatchObject({ startClock: null, endClock: null, endDayOffset: 0, index: 1 });
  });
  it("jedna zmiana: tempo zespołu = tempo zmiany; sekundy zaokrąglone", () => {
    expect(plan([{ distanceKm: 0.1, paceSPerKm: 333 }]).legs[0]!.seconds).toBe(33);
    expect(plan([leg]).avgPaceSPerKm).toBe(300);
  });
  it("totalKm bez szumu zmiennoprzecinkowego (0,1 + 0,2)", () => {
    expect(plan([{ distanceKm: 0.1, paceSPerKm: 300 }, { distanceKm: 0.2, paceSPerKm: 300 }]).totalKm).toBe(0.3);
  });
  it("nie mutuje wejścia", () => {
    const input = [{ ...leg }];
    relayPlan(input, "09:00");
    expect(input).toEqual([leg]);
  });
  it("etykieta: ułamkowy dystans bez zbędnych zer i bez „:60”", () => {
    const label = relayLegLabel(plan([{ distanceKm: 2.5, paceSPerKm: 299.6 }]).legs[0]!);
    expect(label.startsWith("2.5 km")).toBe(true);
    expect(label).not.toMatch(/:60/);
  });
});

describe("stan w adresie (przegląd #1061)", () => {
  it("round-trip dla krańców i dystansów ułamkowych", () => {
    const state = {
      startTime: "00:00",
      legs: [
        { distanceKm: 0.1, paceSPerKm: 120 },
        { distanceKm: 50, paceSPerKm: 1200 },
        { distanceKm: 1.234, paceSPerKm: 333 },
      ],
    };
    const code = encodeRelayState(state);
    expect(code).toBe("0000_0.1@120_50@1200_1.234@333");
    expect(decodeRelayState(code)).toEqual(state);
  });
  it("tempo ułamkowe jest zaokrąglane przy zapisie", () => {
    expect(encodeRelayState({ startTime: null, legs: [{ distanceKm: 5, paceSPerKm: 330.6 }] })).toBe("_5@331");
  });
  it("niepoprawny start przy zapisie → pusta głowa, decode daje startTime null", () => {
    const code = encodeRelayState({ startTime: "25:00", legs: [{ distanceKm: 5, paceSPerKm: 300 }] });
    expect(code).toBe("_5@300");
    expect(decodeRelayState(code)?.startTime).toBeNull();
  });
  it("RELAY_MAX_LEGS zmian dekoduje się, +1 → null", () => {
    const make = (n: number) => `0900_${Array.from({ length: n }, () => "5@300").join("_")}`;
    expect(decodeRelayState(make(RELAY_MAX_LEGS))?.legs).toHaveLength(RELAY_MAX_LEGS);
    expect(decodeRelayState(make(RELAY_MAX_LEGS + 1))).toBeNull();
  });
  it("dekoder: 2400 i 2360 → null; 0000 i 2359 OK", () => {
    expect(decodeRelayState("2400_5@300")).toBeNull();
    expect(decodeRelayState("2360_5@300")).toBeNull();
    expect(decodeRelayState("0000_5@300")?.startTime).toBe("00:00");
    expect(decodeRelayState("2359_5@300")?.startTime).toBe("23:59");
  });
  it("dekoder odrzuca formaty, których koder nie produkuje", () => {
    for (const bad of ["0900_5@300_", "0900__5@300", "0900_5.@300", "0900_.5@300", "0900_5@300x", "0900_5.1234@300", "0900_100@300", "0900_5@30000", "0900_-5@300", "0900_5,5@300", "09:00_5@300", "900_5@300", " 0900_5@300"]) {
      expect(decodeRelayState(bad), bad).toBeNull();
    }
  });
  it("dekoder przepuszcza wartości spoza zakresów, a relayPlan je odrzuca", () => {
    const d = decodeRelayState("_0.05@100")!;
    expect(d).not.toBeNull();
    expect(relayPlan(d.legs, d.startTime)).toEqual({ issue: "distance" });
    const d2 = decodeRelayState("_5@99")!;
    expect(relayPlan(d2.legs, d2.startTime)).toEqual({ issue: "pace" });
  });
  it("nie-string na wejściu → null", () => {
    expect(decodeRelayState(123 as unknown as string)).toBeNull();
  });
});
