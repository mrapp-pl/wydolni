import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";

/** Empty calendar (no logged days in the visible range): exactly one primary action to start logging. */
export function CalendarEmptyAction({ empty }: { empty: boolean }) {
  if (!empty) return null;
  return (
    <div>
      <ButtonLink href="/app/zywienie" size="sm">
        {t("nutrition.calendar.emptyAction")}
      </ButtonLink>
    </div>
  );
}
