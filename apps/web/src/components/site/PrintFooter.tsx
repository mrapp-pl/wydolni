import { printSiteUrl } from "@wydolni/core/site";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";

/** Stopka wydruku (#753): „Wydolni — za darmo, bez konta: adres strony”. Widoczna tylko przy drukowaniu. */
export function PrintFooter({ path }: { path: string }) {
  return <p className="hidden text-sm print:block">{t("site.printFooter", { url: printSiteUrl(path) })}</p>;
}
