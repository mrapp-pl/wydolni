import type { AthleteZones } from "@wydolni/core/athlete";
import { PACE_COEFFICIENTS, PACE_ZONES } from "@wydolni/core/paces";
import { formatPaceRange } from "@wydolni/core/plan-week";
import { formatPace } from "@wydolni/core/time";
import { hrReportZones, type HrReportLimits } from "@wydolni/core/zones";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

function hrRange(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min}–${max}`;
  if (max !== null) return `≤ ${max}`;
  if (min !== null) return `≥ ${min}`;
  return "—";
}

/** `noPaces`: text when there is no base result; the default one tells the runner to enter it. */
export function ZonesTable({ zones, noPaces = t("plan.profile.noPaces") }: { zones: AthleteZones; noPaces?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {zones.t10k !== null ? (
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <p className="text-md text-ink">
            {t("plan.profile.t10k")}: <span className="font-numeric font-semibold">{formatPace(zones.t10k)}</span>
          </p>
          {zones.threshold ? (
            <p className="text-md text-ink">
              {t("plan.profile.threshold")}: <span className="font-numeric font-semibold">{formatPaceRange(zones.threshold.pace)}</span>{" "}
              <span className="text-muted">({t(`plan.profile.thresholdSource.${zones.threshold.source}` as MessageKey)})</span>
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-md text-muted">{noPaces}</p>
      )}
      {zones.hr ? (
        <p className="text-sm text-muted">{t("plan.profile.hrSource", { source: t(`plan.profile.hrZoneSource.${zones.hr.report ? "report" : zones.hr.source}` as MessageKey) })}</p>
      ) : (
        <p className="text-sm text-muted">{t("plan.profile.noHr")}</p>
      )}
      {zones.hr?.report ? <ReportZonesTable limits={zones.hr.report} calculated={zones.hr.zones.some((z) => z.source !== "lab")} /> : null}
      {zones.paces || zones.hr ? (
        <ScrollRegion label={t("plan.profile.zones")}>
          <table className="w-full border-collapse text-md">
            <caption className="sr-only">{t("plan.profile.zones")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("plan.profile.zone")}
                </th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("plan.profile.pace")}
                </th>
                <th scope="col" className="py-2 font-medium">
                  {t("plan.profile.hr")}
                </th>
              </tr>
            </thead>
            <tbody>
              {PACE_ZONES.map((zone) => {
                const hr = zones.hr?.zones.find((z) => z.code === zone);
                return (
                  <tr key={zone} className="border-b border-line last:border-0 even:bg-zebra">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      <span className="font-semibold">{zone}</span>
                      <span className="block text-sm text-muted sm:ml-2 sm:inline">{PACE_COEFFICIENTS[zone].label}</span>
                    </th>
                    <td className="py-2 pr-3 font-numeric whitespace-nowrap">{zones.paces ? formatPaceRange(zones.paces[zone]) : "—"}</td>
                    <td className="py-2 font-numeric whitespace-nowrap">{hr ? hrRange(hr.min, hr.max) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollRegion>
      ) : null}
    </div>
  );
}

/** Pięć stref z raportu i ich nazwy w aplikacji — „strefa 2” z raportu to nie to samo co „Z2” w aplikacji. */
function ReportZonesTable({ limits, calculated }: { limits: HrReportLimits; calculated: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <ScrollRegion label={t("plan.profile.report.tableTitle")}>
        <table className="w-full border-collapse text-md">
          <caption className="sr-only">{t("plan.profile.report.tableTitle")}</caption>
          <thead>
            <tr className="border-b border-line text-left text-sm text-muted">
              <th scope="col" className="py-2 pr-3 font-medium">
                {t("plan.profile.report.zone")}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {t("plan.profile.hr")}
              </th>
              <th scope="col" className="py-2 font-medium">
                {t("plan.profile.report.inApp")}
              </th>
            </tr>
          </thead>
          <tbody>
            {hrReportZones(limits).map(({ zone, min, max }) => (
              <tr key={zone} className="border-b border-line last:border-0 even:bg-zebra">
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {t("plan.profile.report.zoneName", { zone })}
                </th>
                <td className="py-2 pr-3 font-numeric whitespace-nowrap">{hrRange(min, max)}</td>
                <td className="py-2">{t(`plan.profile.report.app${zone}` as MessageKey)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      {calculated ? <p className="max-w-prose text-sm text-muted">{t("plan.profile.report.calculated")}</p> : null}
    </div>
  );
}
