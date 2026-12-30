import { describe, expect, it } from "vitest";
import { OBSERVATION_PRIORITY, observationTextParams, weekObservations } from "@wydolni/core/week-observations";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

describe("weekly observation texts", () => {
  it("every rule has a text (the screens build the key from the rule name)", () => {
    const hasText = (rule: string) => {
      const key = `nutrition.weekSummary.obs.${rule}`;
      return t(key as MessageKey) !== key;
    };
    expect(hasText("NOT_A_RULE")).toBe(false);
    expect(OBSERVATION_PRIORITY.filter((rule) => !hasText(rule))).toEqual([]);
  });

  it("the summary is also shown for a past week, so no line calls it this week", () => {
    const keys = ["nutrition.weekSummary.observations", "coachHub.nutrition.empty", ...OBSERVATION_PRIORITY.map((rule) => `nutrition.weekSummary.obs.${rule}`)];
    expect(keys.map((key) => t(key as MessageKey)).filter((text) => /tego tygodnia|tym tygodniu/i.test(text))).toEqual([]);
  });

  it("resting HR note names both signals and suggests lighter days, without health wording (#2110)", () => {
    const [o] = weekObservations({ loggedDays: 7, rhrElevated: { days: 4, avgBpm: 56, usualBpm: 50 }, sleepShort: { avgHours: 6.2, usualHours: 7.4, diffMin: 72 } });
    expect(t(`nutrition.weekSummary.obs.${o!.rule}` as MessageKey, observationTextParams(o!.params))).toBe(
      "Tętno spoczynkowe wyższe niż zwykle przez 4 dni z rzędu (średnio 56, zwykle 50 ud./min), a sen krótszy średnio o 72 min — rozważ kilka lżejszych dni",
    );
  });
});
