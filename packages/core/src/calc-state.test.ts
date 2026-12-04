import { describe, expect, it } from "vitest";
import {
  CALC_STATE_MAX_INPUT,
  CALC_STATE_SPECS,
  decodeCalcState,
  defaultCalcState,
  encodeCalcState,
  type CalcStateId,
} from "./calc-state";

const IDS = Object.keys(CALC_STATE_SPECS) as CalcStateId[];

/** Przykładowa poprawna wartość dla każdego rodzaju pola (inna niż domyślna). */
function sample(id: CalcStateId) {
  const state: Record<string, string> = {};
  for (const [name, spec] of Object.entries(CALC_STATE_SPECS[id])) {
    switch (spec.kind) {
      case "oneOf":
        state[name] = spec.values.find((v) => v !== spec.default)!;
        break;
      case "bool":
        state[name] = "1";
        break;
      case "clock":
        state[name] = "49:30";
        break;
      case "decimal":
        state[name] = "21,1";
        break;
      case "int":
        state[name] = "185";
        break;
      case "tod":
        state[name] = "09:30";
        break;
      case "list":
        state[name] = "10 21,1";
        break;
      case "date":
        state[name] = "2027-04-18";
        break;
    }
  }
  return state;
}

describe("calc-state", () => {
  it.each(IDS)("round-trip: %s", (id) => {
    const s = sample(id);
    const { state, accepted } = decodeCalcState(id, encodeCalcState(id, s));
    expect(state).toEqual(s);
    expect(accepted).toBe(Object.keys(s).length);
  });

  it.each(IDS)("domyślny stan koduje się do pustego tekstu i wraca jako domyślny: %s", (id) => {
    expect(encodeCalcState(id, defaultCalcState(id))).toBe("");
    expect(decodeCalcState(id, "")).toEqual({ state: defaultCalcState(id), accepted: 0 });
    expect(decodeCalcState(id, null).accepted).toBe(0);
  });

  it("przyjmuje ?-prefiks, URLSearchParams i obiekt searchParams", () => {
    const a = decodeCalcState("pace", "?distance=hm&time=1:45:00");
    const b = decodeCalcState("pace", new URLSearchParams("distance=hm&time=1:45:00"));
    const c = decodeCalcState("pace", { distance: ["hm", "5k"], time: "1:45:00" });
    expect(a.state.distance).toBe("hm");
    expect(a.state.time).toBe("1:45:00");
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it("złośliwe wejścia wracają do wartości domyślnych", () => {
    const bad = "time=4:60&pace=abc&distance=%3Cscript%3E&distanceCustom=-5&unit=yd&step=7&negative=99";
    const { state, accepted } = decodeCalcState("pace", bad);
    expect(state).toEqual(defaultCalcState("pace"));
    expect(accepted).toBe(0);
  });

  it("odrzuca ujemne, nie-liczby i „4:60” w polach liczbowych i czasowych", () => {
    expect(decodeCalcState("runKcal", "weight=-70&distance=abc").accepted).toBe(0);
    expect(decodeCalcState("hrZones", "hrmax=-1&age=1e3&rest=12345").accepted).toBe(0);
    expect(decodeCalcState("carbo", "time=4:60").accepted).toBe(0);
    expect(decodeCalcState("carbo", "time=4:59").state.time).toBe("4:59");
  });

  it("za długie wartości i za długi zapis są odrzucane", () => {
    expect(decodeCalcState("carbo", `weight=${"1".repeat(40)}`).accepted).toBe(0);
    expect(decodeCalcState("carbo", `weight=70&x=${"a".repeat(CALC_STATE_MAX_INPUT)}`).accepted).toBe(0);
  });

  it("obce klucze są ignorowane, a koder nie zapisuje niepoprawnych ani obcych pól", () => {
    expect(decodeCalcState("cooper", "evil=1&__proto__=2&distance=2400").state).toEqual({ distance: "2400" });
    expect(encodeCalcState("cooper", { distance: "2400", evil: "1" })).toBe("distance=2400");
    expect(encodeCalcState("carbo", { weight: "abc", time: "4:60" })).toBe("");
  });

  it("zachowuje przecinek dziesiętny i dwukropek (znaki zakodowane w adresie)", () => {
    const text = encodeCalcState("course", { distance: "custom", distanceCustom: "12,5", time: "1:02:03" });
    expect(decodeCalcState("course", text).state).toMatchObject({ distance: "custom", distanceCustom: "12,5", time: "1:02:03" });
  });
});

describe("taper state", () => {
  it("koduje i odczytuje pola Taperu", () => {
    const q = encodeCalcState("taper", { peak: "55,5", weeks: "2" });
    const { state, accepted } = decodeCalcState("taper", q);
    expect(accepted).toBe(2);
    expect(state).toMatchObject({ peak: "55,5", weeks: "2" });
  });
  it("odrzuca zły tydzień", () => {
    expect(decodeCalcState("taper", "weeks=9&peak=abc").accepted).toBe(0);
  });
});

describe("annualGoal state", () => {
  it("koduje i odczytuje pola Celu rocznego", () => {
    const q = encodeCalcState("annualGoal", { year: "2028", goal: "1000", runs: "4", done: "120,5" });
    const { state, accepted } = decodeCalcState("annualGoal", q);
    expect(accepted).toBe(4);
    expect(state).toMatchObject({ year: "2028", goal: "1000", runs: "4", done: "120,5" });
  });
  it("odrzuca nieznany rok i zły km", () => {
    expect(decodeCalcState("annualGoal", "year=1999&goal=abc").accepted).toBe(0);
  });
});

describe("midRace state", () => {
  it("koduje i odczytuje pola Na trasie", () => {
    const q = encodeCalcState("midRace", { distance: "marathon", goal: "3:30:00", atKm: "21,1", elapsed: "1:40:00" });
    const { state, accepted } = decodeCalcState("midRace", q);
    expect(accepted).toBe(4);
    expect(state).toMatchObject({ distance: "marathon", goal: "3:30:00", atKm: "21,1", elapsed: "1:40:00" });
  });
  it("odrzuca złe wartości", () => {
    expect(decodeCalcState("midRace", "goal=abc&atKm=x").accepted).toBe(0);
  });
});

describe("handicap state (#1269)", () => {
  it("round-trips paces, distance and mode, drops junk", () => {
    const q = encodeCalcState("handicap", { mode: "meeting", paceA: "5:00", paceB: "6:00", km: "10" });
    expect(decodeCalcState("handicap", new URLSearchParams(q)).state).toEqual({ mode: "meeting", paceA: "5:00", paceB: "6:00", km: "10" });
    const bad = decodeCalcState("handicap", new URLSearchParams("mode=x&paceA=abc&km=-"));
    expect(bad.state).toEqual(defaultCalcState("handicap"));
  });
});

describe("personalExponent state (#1425)", () => {
  it("round-trips both results", () => {
    const q = encodeCalcState("personalExponent", { distanceA: "10k", timeA: "50:00", distanceB: "marathon", timeB: "3:55:00" });
    const { state, accepted } = decodeCalcState("personalExponent", q);
    expect(accepted).toBe(4);
    expect(state).toMatchObject({ distanceA: "10k", timeA: "50:00", distanceB: "marathon", timeB: "3:55:00" });
  });
  it("drops junk and falls back to default distances", () => {
    const { state, accepted } = decodeCalcState("personalExponent", "timeA=abc&distanceB=zzz&x=1");
    expect(accepted).toBe(0);
    expect(state.distanceA).toBe("5k");
    expect(state.distanceB).toBe("hm");
  });
});

describe("raceWeek state", () => {
  it("keeps only a valid ISO date", async () => {
    const { decodeCalcState, encodeCalcState } = await import("./calc-state");
    expect(encodeCalcState("raceWeek", { date: "2027-04-18" })).toBe("date=2027-04-18");
    expect(encodeCalcState("raceWeek", { date: "2027-02-30" })).toBe("");
    expect(decodeCalcState("raceWeek", "date=2027-04-18")).toEqual({ state: { date: "2027-04-18" }, accepted: 1 });
    expect(decodeCalcState("raceWeek", "date=18.04.2027").accepted).toBe(0);
  });
});

describe("negativeSplit state", () => {
  it("round-trips non-default inputs and keeps the example as a bare address", () => {
    expect(encodeCalcState("negativeSplit", { distance: "10k", goal: "50:00", percent: "2" })).toBe("");
    const q = encodeCalcState("negativeSplit", { distance: "hm", goal: "1:45:00", percent: "3" });
    expect(decodeCalcState("negativeSplit", q)).toEqual({ state: { distance: "hm", goal: "1:45:00", percent: "3" }, accepted: 3 });
  });
  it("drops junk values", () => {
    const { state, accepted } = decodeCalcState("negativeSplit", "distance=ultra&goal=abc&percent=9");
    expect(accepted).toBe(0);
    expect(state).toEqual({ distance: "10k", goal: "50:00", percent: "2" });
  });
});
