import { weekdayShort } from "@wydolni/core/calendar";
import { sleepNightBars, type SleepBalance } from "@wydolni/core/sleep-balance";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmtSigned } from "@/components/nutrition/format";

const BAR_W = 14;
const GAP = 8;
const HALF = 20;

/** Pasek nocy: różnica każdej zapisanej nocy względem Twojej zwykłej (powyżej osi = dłużej). Skala z core, opis tekstowy w `aria-label`. */
export function SleepNightsStrip({ balance }: { balance: Pick<SleepBalance, "perNight"> }) {
  const bars = sleepNightBars(balance);
  if (bars.length === 0) return null;
  const width = bars.length * (BAR_W + GAP) - GAP;
  const text = bars.map((b) => `${weekdayShort(b.day)} ${fmtSigned(b.diffHours, 1)} h`).join(", ");
  return (
    <figure className="flex flex-col gap-1" data-testid="sleep-nights-strip">
      <svg role="img" aria-label={t("goals.trends.sleepConsistency.stripLabel", { nights: text })} viewBox={`0 0 ${width} ${HALF * 2}`} className="h-12 w-full max-w-xs text-muted">
        <line x1={0} x2={width} y1={HALF} y2={HALF} stroke="currentColor" strokeWidth={1} opacity={0.5} />
        {bars.map((b, i) => {
          const h = Math.max(1, Math.abs(b.ratio) * (HALF - 1));
          return <rect key={b.day} x={i * (BAR_W + GAP)} y={b.ratio >= 0 ? HALF - h : HALF} width={BAR_W} height={h} rx={2} fill="var(--rest)" />;
        })}
      </svg>
      <figcaption className="text-sm text-muted">{t("goals.trends.sleepConsistency.stripCaption")}</figcaption>
    </figure>
  );
}
