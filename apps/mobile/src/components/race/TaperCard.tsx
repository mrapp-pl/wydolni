// Phone twin of the web race hub "Taper" card. Same core output and wording; training guidance, not medical advice.

import { formatKm } from "@wydolni/core/plan-week";
import type { TaperPreview } from "@wydolni/core/taper";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

export function TaperCard({ preview }: { preview: TaperPreview }) {
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("races.hub.taper.title")}
      </AppText>
      <AppText>{t("races.hub.taper.intro", { peak: formatKm(preview.peakKm) })}</AppText>
      {preview.weeks.map((w) => {
        const label = w.weeksBeforeRace === 0 ? t("races.hub.taper.raceWeek") : tp("races.hub.taper.week", w.weeksBeforeRace);
        const plan = t("races.hub.taper.plan", { km: formatKm(w.planKm) });
        const taper = t("races.hub.taper.taper", { km: formatKm(w.km) });
        return (
          <AppText key={w.weeksBeforeRace} accessibilityLabel={`${label}: ${plan}, ${taper}`}>
            {label}: {plan} → {taper}
          </AppText>
        );
      })}
      <AppText variant="caption" tone="muted">
        {t("races.hub.taper.disclaimer")}
      </AppText>
    </Card>
  );
}
