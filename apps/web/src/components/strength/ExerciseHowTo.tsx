import type { ExerciseInstructions } from "@wydolni/core/strength-instructions";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/ui/SectionTitle";

/** How to do the exercise. Only checked texts reach it (see core `exerciseInstructions`). */
export function ExerciseHowTo({ text }: { text: ExerciseInstructions }) {
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      <SectionTitle>{t("strength.browse.howTo")}</SectionTitle>
      {([["howStart", text.start], ["howMove", text.move]] as const).map(([label, value]) => (
        <p key={label} className="max-w-prose text-md text-ink">
          <span className="block text-sm text-muted">{t(`strength.browse.${label}`)}</span>
          {value}
        </p>
      ))}
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted">{t("strength.browse.howMistakes")}</p>
        <ul className="list-disc pl-5 text-md text-ink">
          {text.mistakes.map((m) => <li key={m}>{m}</li>)}
        </ul>
      </div>
    </div>
  );
}
