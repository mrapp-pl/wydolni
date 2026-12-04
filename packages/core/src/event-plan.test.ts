import { describe, expect, it } from "vitest";
import { eventPlan } from "./event-plan";

const base = { participants: 80, distanceKm: 10, loops: 2, slowestPaceSecPerKm: 420 };

describe("eventPlan", () => {
  it("liczy punkty, kubki i czas zamknięcia dla 10 km w 2 pętlach", () => {
    expect(eventPlan(base)).toEqual({
      loopKm: 5,
      marshalPoints: 7,
      aidPassesPerRunner: 2,
      aidStations: 1,
      cups: 352,
      closingSeconds: 4200,
    });
  });

  it("bez pętli punkty z wodą odpowiadają przejściom", () => {
    const plan = eventPlan({ ...base, loops: 1 })!;
    expect(plan.aidStations).toBe(2);
    expect(plan.marshalPoints).toBe(12);
  });

  it("dystans krótszy niż odstęp wody → brak punktów i kubków", () => {
    const plan = eventPlan({ ...base, distanceKm: 3, loops: 1 })!;
    expect(plan.aidStations).toBe(0);
    expect(plan.cups).toBe(0);
  });

  it("własne odstępy i liczba kubków", () => {
    const plan = eventPlan({ ...base, distanceKm: 5, loops: 1, marshalSpacingKm: 2, aidSpacingKm: 2.5, cupsPerPass: 1 })!;
    expect(plan.marshalPoints).toBe(5);
    expect(plan.aidPassesPerRunner).toBe(2);
    expect(plan.cups).toBe(176);
  });

  it("zaokrągla czas zamknięcia do pełnych sekund", () => {
    expect(eventPlan({ ...base, distanceKm: 5.3, loops: 1, slowestPaceSecPerKm: 401 })!.closingSeconds).toBe(2125);
  });

  it("odrzuca nieprawidłowe dane", () => {
    for (const bad of [
      { participants: 0 },
      { participants: 1.5 },
      { loops: 0 },
      { loops: 2.5 },
      { distanceKm: 0 },
      { distanceKm: Number.NaN },
      { slowestPaceSecPerKm: -1 },
      { marshalSpacingKm: 0 },
      { aidSpacingKm: Number.POSITIVE_INFINITY },
      { cupsPerPass: -1 },
    ]) {
      expect(eventPlan({ ...base, ...bad }), JSON.stringify(bad)).toBeNull();
    }
  });
});
