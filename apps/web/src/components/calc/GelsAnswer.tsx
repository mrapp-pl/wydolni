import { GEL_PRESETS, gelPresetAnswer } from "@wydolni/core/nutrition";
import { t, tp } from "@wydolni/ui-tokens/i18n";

// Odpowiedź na „ile żeli na półmaraton/maraton”: liczby wyłącznie z core (gelPresetAnswer), nie wpisane ręcznie.
export function GelsAnswer() {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{t("calc.calculators.gels.answerTitle")}</h2>
      <p className="text-md text-ink">{t("calc.calculators.gels.answerIntro")}</p>
      <ul className="list-disc pl-5 text-md text-ink">
        {GEL_PRESETS.map((p) => {
          const a = gelPresetAnswer(p);
          return (
            <li key={p.id}>
              {t("calc.calculators.gels.answerItem", {
                preset: t(`calc.calculators.gels.presets.${p.id}`),
                count: tp("calc.calculators.gels.gelsCount", a.gels),
                total: a.totalCarbsG,
              })}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted">{t("calc.calculators.gels.answerNote")}</p>
    </section>
  );
}
