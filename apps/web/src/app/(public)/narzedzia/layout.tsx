import { t } from "@wydolni/ui-tokens/i18n";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { ToolNextSteps } from "@/components/site/ToolNextSteps";
import { NEXT_LINKS, type NextId } from "@/lib/tool-next";

const labels = Object.fromEntries(
  (Object.keys(NEXT_LINKS) as NextId[]).map((id) => [id, t(`calc.toolNext.${id}`)]),
) as Record<NextId, string>;

/** Wspólny dół wszystkich narzędzi: „Co dalej?” (nie pojawia się na samym /narzedzia). */
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolNextSteps title={t("calc.toolNext.title")} labels={labels}>
        <CalcSuggestLink />
      </ToolNextSteps>
    </>
  );
}
