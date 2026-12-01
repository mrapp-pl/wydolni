import { t } from "@wydolni/ui-tokens/i18n";

/** Jedno zdanie obietnicy produktu pod nagłówkiem stron wejściowych z wyszukiwarki (#746). Zawsze widoczne. */
export function FreeNote() {
  return <p className="text-sm text-muted">{t("site.freeNote")}</p>;
}
