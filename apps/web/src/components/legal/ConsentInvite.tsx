import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { GatedPurpose } from "./ConsentGate";

/** Ekran z pełną bramką (informacja + pole zgody) dla danego celu. */
const GATE_SCREEN: Record<GatedPurpose, string> = {
  health_data: "/app/cele",
  nutrition_data: "/app/zywienie",
};

/**
 * Krótkie zaproszenie w miejscu kart z Danymi o zdrowiu, gdy nie ma zgody (np. „Dziś”). Zgodę wyraża się
 * na ekranie modułu w `ConsentGate` — tu tylko informacja i przejście.
 */
export function ConsentInvite({ purpose }: { purpose: GatedPurpose }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t(`legal.gate.invite.${purpose}.title`)}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t(`legal.gate.invite.${purpose}.text`)}</p>
      <div>
        <ButtonLink href={GATE_SCREEN[purpose]} variant="secondary">
          {t(`legal.gate.invite.${purpose}.action`)}
        </ButtonLink>
      </div>
    </Card>
  );
}
