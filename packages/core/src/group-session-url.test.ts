import { describe, expect, it } from "vitest";
import { DEFAULT_GROUP_STATE, parseGroupState, parseGroupVariant, serializeGroupState, toGroupInputs } from "./group-session-url";

const parse = (qs: string) => parseGroupState(new URLSearchParams(qs));

describe("parseGroupState", () => {
  it("brak parametrów → domyślny stan", () => {
    expect(parse("")).toEqual(DEFAULT_GROUP_STATE);
  });

  it("zapis i odczyt dają ten sam stan", () => {
    const state = {
      workout: { reps: 8, distanceM: 400, zone: "I" as const, restS: 60 },
      groups: [
        { kind: "5k" as const, timeSeconds: 1500 },
        { kind: "hm" as const, timeSeconds: 6000 },
        { kind: "10k" as const, timeSeconds: 3000 },
      ],
    };
    expect(parse(serializeGroupState(state))).toEqual(state);
  });

  it("złośliwe i błędne wartości → domyślne", () => {
    const s = parse("z=<script>&n=999&d=-5&r=abc&g=zzz,10k-1,10k-99999999");
    expect(s).toEqual(DEFAULT_GROUP_STATE);
  });

  it("najwyżej 5 grup, błędne wpisy są pomijane", () => {
    const s = parse("g=10k-3000,xx,10k-3100,10k-3200,10k-3300,10k-3400,10k-3500");
    expect(s.groups).toHaveLength(5);
    expect(s.groups[1]!.timeSeconds).toBe(3100);
  });

  it("toGroupInputs mapuje wpisy na wejście groupPaces", () => {
    expect(toGroupInputs([{ kind: "5k", timeSeconds: 1500 }])).toEqual([{ result: { kind: "5k", timeSeconds: 1500 } }]);
  });
});

describe("wariant objętości w adresie", () => {
  const v = (qs: string) => parseGroupVariant(new URLSearchParams(qs));

  it("brak, obca i złośliwa wartość → base", () => {
    expect(v("")).toBe("base");
    expect(v("v=zzz")).toBe("base");
    expect(v("v=<script>")).toBe("base");
  });

  it("zapis i odczyt dają ten sam wariant; base nie dopisuje parametru", () => {
    for (const id of ["lighter", "stronger"] as const) {
      expect(v(serializeGroupState(DEFAULT_GROUP_STATE, id))).toBe(id);
    }
    expect(serializeGroupState(DEFAULT_GROUP_STATE)).not.toContain("v=");
    expect(serializeGroupState(DEFAULT_GROUP_STATE, "base")).toBe(serializeGroupState(DEFAULT_GROUP_STATE));
  });

  it("wariant nie zmienia odczytu reszty stanu", () => {
    expect(parseGroupState(new URLSearchParams(serializeGroupState(DEFAULT_GROUP_STATE, "stronger")))).toEqual(DEFAULT_GROUP_STATE);
  });
});
