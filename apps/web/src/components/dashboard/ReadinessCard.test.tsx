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
});

describe("ReadinessCard last hard session (#2187)", () => {
  it("one muted line with the Warsaw weekday, hours and minutes; nothing without a session", () => {
    const html = renderToStaticMarkup(<ReadinessCard days={baseline} today={TODAY} lastHard={{ hoursAgo: 36, day: "2026-12-01", durationMin: 60 }} />);
    expect(html).toContain("Ostatni mocny trening: wtorek, 36 h temu (60 min)");
    expect(renderToStaticMarkup(<ReadinessCard days={baseline} today={TODAY} />)).not.toContain("readiness-last-hard");
  });
});
