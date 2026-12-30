import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TrendDay } from "@wydolni/core/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { todayAdvice, type TodaySession } from "@wydolni/core/today-focus";
import { ReadinessCard, lastHardLine } from "./ReadinessCard";
import { readinessView } from "./readiness-model";

function card(days: readonly TrendDay[], over: { session?: TodaySession; longRun?: boolean; fromCoach?: boolean; easierPlanProposed?: boolean } = {}, plannedToday?: { kind: "run"; unit: string } | null) {
  const view = readinessView(days, TODAY);
  const advice = todayAdvice({ readiness: view.kind === "ready" ? view : null, session: "planned", ...over });
  return renderToStaticMarkup(<ReadinessCard days={days} today={TODAY} advice={advice} plannedToday={plannedToday} />);
}

const TODAY = "2026-12-06";
const dayOffset = (n: number) => new Date(Date.UTC(2026, 11, 6 - n)).toISOString().slice(0, 10);
const baseline: TrendDay[] = Array.from({ length: 14 }, (_, i) => ({ day: dayOffset(i + 1), rhr: 50, hrv: 80, sleepHours: 8 }));

describe("ReadinessCard (#1139)", () => {
  it("shows a hint, not an invented verdict, when today has no entry", () => {
    const html = card(baseline);
    expect(html).toContain(t("dashboard.readiness.none"));
    expect(html).not.toContain(t("dashboard.readiness.verdict.normal"));
  });

  it("spells the normal verdict out in words", () => {
    const html = card([...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]);
    expect(html).toContain(t("dashboard.readiness.verdict.normal"));
    expect(html).toContain(t("dashboard.readiness.noReasons"));
  });

  it("shows the easy verdict with reasons and their numbers", () => {
    const html = card([...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }]);
    expect(html).toContain(t("dashboard.readiness.verdict.easy"));
    expect(html).toContain(t("dashboard.readiness.reasons.RHR_HIGH", { value: 70, baseline: 50 }));
    expect(html).toContain(t("dashboard.readiness.reasons.HRV_LOW", { value: 40, baseline: 80 }));
  });

  it("softens the wording when the baseline is thin", () => {
    const html = card([{ day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]);
    expect(html).toContain(t("dashboard.readiness.lowConfidence"));
  });

  it("shows one quiet hint with a link when an input is missing, and hides it when all are fresh (#1777)", () => {
    const missingHrv: TrendDay[] = Array.from({ length: 14 }, (_, i) => ({ day: dayOffset(i), rhr: 50, sleepHours: 8 }));
    const html = card(missingHrv);
    expect(html).toContain(t("dashboard.readiness.inputsHint.hrv"));
    expect(html).toContain('href="/app/zywienie#wellness"');
    const full = card([...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]);
    expect(full).not.toContain("readiness-inputs-hint");
  });

  it("states the rule and how many signals were counted today (#1747)", () => {
    const html = card([...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }]);
    expect(html).toContain(t("dashboard.readiness.breakdown.rule", { easyAt: 2, restAt: 3, signals: 2 }));
    expect(html).not.toContain(t("dashboard.readiness.breakdown.ruleIllness"));
  });

  describe("one sentence for the day (#2316)", () => {
    const fine = [...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }];
    const bad = [...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }];
    const worst = [...baseline.map((d, i) => (i < 3 ? { ...d, sleepHours: 5 } : d)), { day: TODAY, rhr: 70, hrv: 40, sleepHours: 5 }];
    const SESSIONS = ["planned", "race", "done", "rest", "none"] as const;

    it("every reachable sentence has its Polish text and the visible part is short", () => {
      const seen = new Set<string>();
      for (const days of [fine, bad, worst])
        for (const session of SESSIONS)
          for (const longRun of [false, true])
            for (const easierPlanProposed of [false, true]) {
              const html = card(days, { session, longRun, easierPlanProposed });
              const text = html.match(/data-testid="readiness-advice">([^<]*)</)?.[1] ?? "";
              expect(text).toMatch(/Twojej normy/);
              expect(text.length).toBeLessThan(130);
              seen.add(text);
            }
      expect(seen.size).toBeGreaterThan(12);
    });

    it("says 'as planned' only with a session planned today", () => {
      expect(card(fine)).toContain("możesz trenować, jak zaplanowano");
      expect(card(fine, { session: "none" })).not.toContain("jak zaplanowano");
      expect(card(fine, { easierPlanProposed: true })).not.toContain("jak zaplanowano");
    });

    it("long run: shorter on 'easy', another day on 'rest'", () => {
      expect(card(bad, { longRun: true })).toContain("krótsze lub wolniejsze wybieganie");
      expect(card(worst, { longRun: true })).toContain("przełożenie długiego wybiegania");
    });

    it("mentions the coach when the coach's session would change", () => {
      expect(card(bad, { fromCoach: true })).toContain(t("dashboard.readiness.tellCoach"));
      expect(card(fine, { fromCoach: true })).not.toContain(t("dashboard.readiness.tellCoach"));
    });

    it("folds the numbers: nothing but the sentence before the details", () => {
      const html = card(bad);
      const visible = html.slice(0, html.indexOf("<details")).replace(/<[^>]*>/g, " ");
      expect(visible).not.toMatch(/HRV|\d/);
    });
  });
});

describe("ReadinessCard — HRV 7-day trend line (#2109)", () => {
  const day = (offset: number) => dayOffset(-offset);
  // 60 days of 54/66 ms (range 57–63) before the 7-day window, then a week of low HRV.
  const rows = [
    ...Array.from({ length: 60 }, (_, i) => ({ day: day(-66 + i), rhr: 50, hrv: i % 2 === 0 ? 54 : 66, sleepHours: 7.5 })),
    ...Array.from({ length: 7 }, (_, i) => ({ day: day(-6 + i), rhr: 50, hrv: i === 0 ? 60 : 50, sleepHours: 7.5 })),
  ];

  it("shows the 7-day mean against the normal range with the streak", () => {
    const html = card(rows);
    expect(html).toContain("HRV (śr. 7 dni): 51 ms — poniżej Twojego zwykłego zakresu (57–63 ms) od 3 dni");
  });

  it("no line without enough history", () => {
    const html = card(rows.slice(-10));
    expect(html).not.toContain("śr. 7 dni");
  });

  it("adds one short-sleep line before a planned quality run, and not before an easy run", () => {
    const days = [...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 5.5 }];
    const html = card(days, {}, { kind: "run", unit: "K3" });
    expect(html).toContain(t("dashboard.readiness.shortSleepHard", { slept: "5,5", usual: "8" }));
    expect(card(days, {}, { kind: "run", unit: "E4" })).not.toContain('data-testid="readiness-short-sleep"');
    expect(card(days)).not.toContain('data-testid="readiness-short-sleep"');
  });

  it("keeps one advice on the card: no short-sleep line next to an easy or rest verdict", () => {
    const easy = [...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 5.5 }];
    const rest = [...baseline.filter((d) => d.day < dayOffset(2)), ...[2, 1, 0].map((i) => ({ day: dayOffset(i), rhr: 70, hrv: 40, sleepHours: 5 }))];
    for (const [days, verdict] of [[easy, "easy"], [rest, "rest"]] as const) {
      const html = card(days, {}, { kind: "run", unit: "K3" });
      expect(html).toContain(t(`dashboard.readiness.verdict.${verdict}`));
      expect(html).not.toContain('data-testid="readiness-short-sleep"');
    }
  });
});

describe("lastHardLine", () => {
  it("says today, yesterday or the weekday with hours and minutes", () => {
    const base = { hoursAgo: 36, endDay: "2026-12-08", durationMin: 60, weekday: 2 };
    expect(lastHardLine({ ...base, daysAgo: 0 })).toBe("Ostatni długi lub mocny trening: dziś, 36 h temu (60 min)");
    expect(lastHardLine({ ...base, daysAgo: 1 })).toBe("Ostatni długi lub mocny trening: wczoraj, 36 h temu (60 min)");
    expect(lastHardLine({ ...base, daysAgo: 2 })).toBe("Ostatni długi lub mocny trening: wtorek, 36 h temu (60 min)");
    expect(lastHardLine({ ...base, hoursAgo: null, daysAgo: 0 })).toBe("Ostatni długi lub mocny trening: dziś (60 min)");
    expect(lastHardLine({ ...base, hoursAgo: null, daysAgo: 2 })).toBe("Ostatni długi lub mocny trening: wtorek (60 min)");
  });
});
