import { t } from "@wydolni/ui-tokens/i18n";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { ToolNextSteps } from "@/components/site/ToolNextSteps";
import { NEXT_LINKS, type NextId } from "@/lib/tool-next";

const IDS = Object.keys(NEXT_LINKS) as NextId[];

/** Wspólny dół wszystkich narzędzi: „Co dalej?” (nie pojawia się na samym /narzedzia). */
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  const labels = Object.fromEntries(IDS.map((id) => [id, t(`calc.toolNext.${id}`)])) as Record<NextId, string>;
  return (
    <>
      {children}
      <ToolNextSteps title={t("calc.toolNext.title")} labels={labels}>
        <CalcSuggestLink />
      </ToolNextSteps>
    </>
  );
}
