// Teksty przy zgodach zależne od trybu: zalogowany → dane leżą na koncie i wycofanie od razu je usuwa
// (Polityka prywatności § zgody); bez konta → dane leżą tylko na tym urządzeniu. Wspólne dla web i mobile.
import { t } from "./index";

type Purpose = "health_data" | "nutrition_data" | "marketing_email" | "ai_features";
type ModeText = "exportHint" | "deleteConfirm" | "deleted" | "nothingToDelete" | "confirmWithdraw";

/** Skutek wycofania zgody pokazany przed potwierdzeniem. */
export function consentWithdrawEffect(purpose: Purpose, onAccount: boolean): string {
  if (onAccount && (purpose === "health_data" || purpose === "nutrition_data")) {
    return t(`legal.consents.${purpose}.withdrawEffectAccount`);
  }
  return t(`legal.consents.${purpose}.withdrawEffect`);
}

/** Tekst o miejscu danych („konto” albo „to urządzenie”). `confirmWithdraw` na koncie = „Wycofaj i usuń dane”. */
export const consentModeText = (key: ModeText, onAccount: boolean): string =>
  t(onAccount ? `legal.settings.consents.account.${key}` : `legal.settings.consents.${key}`);

/** Komunikat po wycofaniu (wynik `withdrawConsent` z @wydolni/data). */
export function consentWithdrawMessage(result: { deleted: number | null; deleteFailed: boolean }): { ok: boolean; text: string } {
  if (result.deleteFailed) return { ok: false, text: t("legal.settings.consents.account.withdrawnDeleteFailed") };
  return {
    ok: true,
    text: t(result.deleted !== null ? "legal.settings.consents.account.withdrawnDeleted" : "legal.settings.consents.withdrawnDone"),
  };
}
