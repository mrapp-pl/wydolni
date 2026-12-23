import { t } from "@wydolni/ui-tokens/i18n";

/** "Could not save" line under a form or a list, used with `useSave`; renders nothing without an error. */
export function SaveError({ show }: { show: boolean }) {
  return show ? (
    <p role="alert" className="text-md text-bad">
      {t("common.saveError")}
    </p>
  ) : null;
}
