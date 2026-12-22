import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TrendDay } from "@wydolni/core/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { ReadinessCard } from "./ReadinessCard";

const TODAY = "2026-12-06";
const dayOffset = (n: number) => new Date(Date.UTC(2026, 11, 6 - n)).toISOString().slice(0, 10);
const baseline: TrendDay[] = Array.from({ length: 14 }, (_, i) => ({ day: dayOffset(i + 1), rhr: 50, hrv: 80, sleepHours: 8 }));

describe("ReadinessCard (#1139)", () => {
  it("shows a hint, not an invented verdict, when today has no entry", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={baseline} today={TODAY} />);
    expect(html).toContain(t("dashboard.readiness.none"));
    expect(html).not.toContain(t("dashboard.readiness.verdict.normal"));
  });

  it("spells the normal verdict out in words", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={[...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]} today={TODAY} />);
    expect(html).toContain(t("dashboard.readiness.verdict.normal"));
    expect(html).toContain(t("dashboard.readiness.noReasons"));
  });

  it("shows the easy verdict with reasons and their numbers", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={[...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }]} today={TODAY} />);
    expect(html).toContain(t("dashboard.readiness.verdict.easy"));
    expect(html).toContain(t("dashboard.readiness.reasons.RHR_HIGH", { value: 70, baseline: 50 }));
    expect(html).toContain(t("dashboard.readiness.reasons.HRV_LOW", { value: 40, baseline: 80 }));
  });

  it("softens the wording when the baseline is thin", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={[{ day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]} today={TODAY} />);
    expect(html).toContain(t("dashboard.readiness.lowConfidence"));
  });

  it("shows one quiet hint with a link when an input is missing, and hides it when all are fresh (#1777)", () => {
    const missingHrv: TrendDay[] = Array.from({ length: 14 }, (_, i) => ({ day: dayOffset(i), rhr: 50, sleepHours: 8 }));
    const html = renderToStaticMarkup(<ReadinessCard days={missingHrv} today={TODAY} />);
    expect(html).toContain(t("dashboard.readiness.inputsHint.hrv"));
    expect(html).toContain('href="/app/zywienie"');
    const full = renderToStaticMarkup(<ReadinessCard days={[...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]} today={TODAY} />);
    expect(full).not.toContain("readiness-inputs-hint");
  });

  it("states the rule and how many signals were counted today (#1747)", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={[...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }]} today={TODAY} />);
    expect(html).toContain(t("dashboard.readiness.breakdown.rule", { easyAt: 2, restAt: 3, signals: 2 }));
    expect(html).not.toContain(t("dashboard.readiness.breakdown.ruleIllness"));
  });

  describe("long-run hint (#1894)", () => {
    const long = { kind: "run", unit: "D1" } as const;
    const fine = [...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }];
    const bad = [...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }];
    const worst = [...baseline.map((d, i) => (i < 3 ? { ...d, sleepHours: 5 } : d)), { day: TODAY, rhr: 70, hrv: 40, sleepHours: 5 }];
    /** The hint block only (it ends where the "why" section starts). */
    const hintOf = (html: string) => html.slice(html.indexOf("long-run-hint"), html.indexOf("<details"));

    it("is hidden when today is not a long-run day", () => {
      expect(renderToStaticMarkup(<ReadinessCard days={bad} today={TODAY} plannedToday={{ kind: "run", unit: "E4" }} />)).not.toContain("long-run-hint");
      expect(renderToStaticMarkup(<ReadinessCard days={bad} today={TODAY} />)).not.toContain("long-run-hint");
    });

    it("adds nothing on a normal day", () => {
      const html = renderToStaticMarkup(<ReadinessCard days={fine} today={TODAY} plannedToday={long} />);
      expect(html).toContain(t("dashboard.readiness.sentence.normal"));
      expect(html).not.toContain("long-run-hint");
    });

    it("easy: suggests a shorter or slower run with the reasons", () => {
      const html = renderToStaticMarkup(<ReadinessCard days={bad} today={TODAY} plannedToday={long} />);
      expect(html).toContain(t("dashboard.readiness.sentence.easy"));
      expect(hintOf(html)).toContain(t("dashboard.readiness.longRun.considerShortening"));
      expect(hintOf(html)).toContain(t("dashboard.readiness.reasons.RHR_HIGH", { value: 70, baseline: 50 }));
    });

    it("rest: suggests moving the run, without shortening advice or a second list of reasons", () => {
      const html = renderToStaticMarkup(<ReadinessCard days={worst} today={TODAY} plannedToday={long} />);
      expect(html).toContain(t("dashboard.readiness.sentence.rest"));
      expect(hintOf(html)).toContain(t("dashboard.readiness.longRun.considerMoving"));
      expect(html).not.toContain(t("dashboard.readiness.longRun.considerShortening"));
      expect(hintOf(html)).not.toContain("<li>");
      expect(html.split(t("dashboard.readiness.reasons.RHR_HIGH", { value: 70, baseline: 50 }))).toHaveLength(2);
    });

    it("is hidden with too little data", () => {
      expect(renderToStaticMarkup(<ReadinessCard days={[{ day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }]} today={TODAY} plannedToday={long} />)).not.toContain("long-run-hint");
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
    const html = renderToStaticMarkup(<ReadinessCard days={rows} today={TODAY} />);
    expect(html).toContain("HRV (śr. 7 dni): 51 ms — poniżej Twojego zwykłego zakresu (57–63 ms) od 3 dni");
  });

  it("no line without enough history", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={rows.slice(-10)} today={TODAY} />);
    expect(html).not.toContain("śr. 7 dni");
  });
});
