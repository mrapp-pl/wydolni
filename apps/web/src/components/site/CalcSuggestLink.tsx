import { t } from "@wydolni/ui-tokens/i18n";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { CALC_SUGGEST_URL } from "@/lib/feedback-links";

/** „Brakuje kalkulatora? Zaproponuj” — szablon zgłoszenia na GitHubie; bez danych użytkownika po naszej stronie. */
export function CalcSuggestLink({ className = "" }: { className?: string }) {
  return (
    <p className={`max-w-prose text-sm text-muted ${className}`.trim()}>
      <ExternalLink href={CALC_SUGGEST_URL} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
        {t("site.feedback.suggestCalc")}
      </ExternalLink>
      <span className="block">{t("site.feedback.suggestCalcNote")}</span>
    </p>
  );
}
