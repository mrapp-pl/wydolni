import type { RhrBandResult } from "@wydolni/core/rhr-trend";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

/** Karta „Tętno spoczynkowe a Twoja norma” (#2346): wszystkie liczby z `restingHrBand` (core), tu tylko wyświetlanie. */
export function RhrBandCard({ model }: { model: RhrBandResult }) {
  const range = { low: model.low ?? 0, high: model.high ?? 0 };
  return (
    <Card className="trends-print-keep flex flex-col gap-1" data-testid="rhr-band">
      <SectionTitle>{t("goals.trends.rhrBand.title")}</SectionTitle>
      {model.state === "insufficient" ? (
        <p className="text-md text-muted">{tp("goals.trends.rhrBand.notEnough", model.missing)}</p>
      ) : (
        <>
          <p className="text-md text-ink">
            {model.state === "above"
              ? tp("goals.trends.rhrBand.above", model.daysAbove, range)
              : model.state === "below"
                ? tp("goals.trends.rhrBand.below", model.daysBelow, range)
                : t("goals.trends.rhrBand.within", range)}
          </p>
          {model.latest && model.usual !== undefined ? (
            <p className="font-numeric text-md text-ink">{t("goals.trends.rhrBand.latest", { bpm: model.latest.bpm, usual: model.usual })}</p>
          ) : null}
        </>
      )}
      <p className="text-sm text-muted">{t("goals.trends.rhrBand.note")}</p>
    </Card>
  );
}
