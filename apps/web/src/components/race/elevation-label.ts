import type { CourseProfile } from "@wydolni/core/course";
import { formatKm } from "@wydolni/core/plan-week";
import { t } from "@wydolni/ui-tokens/i18n";

const whole = (v: number) => (Number.isFinite(v) ? Math.round(v) : 0);

/** Opis profilu dla czytnika ekranu: dystans, przewyższenie, spadek, zakres wysokości i liczba punktów na wykresie. */
export function elevationChartLabel(profile: CourseProfile, markers: { fuel: number; aid: number }): string {
  const base = t("races.course.chartSummary", {
    km: formatKm(profile.distanceM / 1000),
    gain: whole(profile.gainM),
    loss: whole(profile.lossM),
    min: whole(profile.minEleM),
    max: whole(profile.maxEleM),
  });
  const extra: string[] = [];
  if (markers.fuel > 0) extra.push(t("races.course.chartFuelCount", { count: markers.fuel }));
  if (markers.aid > 0) extra.push(t("races.course.chartAidCount", { count: markers.aid }));
  return extra.length > 0 ? `${base} ${extra.join(", ")}.` : base;
}
