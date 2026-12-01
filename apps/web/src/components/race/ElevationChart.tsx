import type { CourseProfile } from "@wydolni/core/course";
import type { FuelIntake } from "@wydolni/core/fueling";
import { formatKm } from "@wydolni/core/plan-week";
import { t } from "@wydolni/ui-tokens/i18n";
import { elevationChartLabel } from "./elevation-label";

const W = 720;
const H = 200;
const PAD = { left: 40, right: 12, top: 14, bottom: 26 };

/**
 * Profil wysokości (SVG, skaluje się do szerokości) z punktami fuelingu (kółka w kolorze akcentu)
 * i punktami odżywczymi (kreski). Liczby osi w kolorze `muted`, linia trasy w `accent`.
 */
export function ElevationChart({
  profile,
  intakes = [],
  aidStationsKm = [],
  intakeLabel,
}: {
  profile: CourseProfile;
  intakes?: readonly FuelIntake[];
  aidStationsKm?: readonly number[];
  intakeLabel?: (intake: FuelIntake) => string;
}) {
  const totalKm = profile.distanceM / 1000;
  const span = Math.max(20, profile.maxEleM - profile.minEleM);
  const lo = Math.floor((profile.minEleM - span * 0.15) / 5) * 5;
  const hi = Math.ceil((profile.maxEleM + span * 0.15) / 5) * 5;
  const x = (km: number) => PAD.left + (km / totalKm) * (W - PAD.left - PAD.right);
  const y = (ele: number) => PAD.top + (1 - (ele - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const eleAtKm = (km: number) => {
    const d = km * 1000;
    const pts = profile.points;
    for (let i = 1; i < pts.length; i++) {
      if (d <= pts[i]![0]) {
        const [d0, e0] = pts[i - 1]!;
        const [d1, e1] = pts[i]!;
        return d1 === d0 ? e1 : e0 + ((e1 - e0) * (d - d0)) / (d1 - d0);
      }
    }
    return pts[pts.length - 1]![1];
  };
  const line = profile.points.map(([d, e], i) => `${i === 0 ? "M" : "L"}${x(d / 1000).toFixed(1)},${y(e).toFixed(1)}`).join(" ");
  const area = `${line} L${x(totalKm).toFixed(1)},${H - PAD.bottom} L${x(0).toFixed(1)},${H - PAD.bottom} Z`;
  const step = totalKm > 30 ? 10 : totalKm > 12 ? 5 : totalKm > 5 ? 2 : 1;
  const ticks: number[] = [];
  for (let k = 0; k <= totalKm + 1e-9; k += step) ticks.push(k);

  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={elevationChartLabel(profile, { fuel: intakes.length, aid: aidStationsKm.length })} className="h-auto w-full">
        <path d={area} fill="var(--accent-soft)" />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
        {[lo, hi].map((ele) => (
          <g key={ele}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(ele)} y2={y(ele)} stroke="var(--line)" />
            <text x={PAD.left - 6} y={y(ele) + 4} textAnchor="end" fontSize={11} fill="var(--muted)" className="font-numeric">
              {Math.round(ele)}
            </text>
          </g>
        ))}
        {ticks.map((k) => (
          <text key={k} x={x(k)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)" className="font-numeric">
            {formatKm(k, 0)}
          </text>
        ))}
        {aidStationsKm.map((k) => (
          <line key={`aid-${k}`} x1={x(k)} x2={x(k)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--muted)" strokeDasharray="3 3">
            <title>{`${t("races.course.aidMarker")}: ${formatKm(k)} km`}</title>
          </line>
        ))}
        {intakes.map((intake, i) => (
          <circle key={i} cx={x(intake.km)} cy={y(eleAtKm(intake.km))} r={6} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2}>
            <title>{intakeLabel ? intakeLabel(intake) : `${t("races.course.fuelMarker")}: ${formatKm(intake.km)} km`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span>
          {t("races.course.chartKm")} · {t("races.course.chartM")}
        </span>
        {intakes.length > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <svg width="12" height="12" aria-hidden="true">
              <circle cx="6" cy="6" r="5" fill="var(--accent)" />
            </svg>
            {t("races.course.fuelMarker")}
          </span>
        ) : null}
        {aidStationsKm.length > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <svg width="14" height="12" aria-hidden="true">
              <line x1="7" x2="7" y1="0" y2="12" stroke="var(--muted)" strokeDasharray="3 3" />
            </svg>
            {t("races.course.aidMarker")}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
