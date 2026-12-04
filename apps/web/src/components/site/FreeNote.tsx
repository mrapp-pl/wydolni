import { t } from "@wydolni/ui-tokens/i18n";

/**
 * Jedno zdanie obietnicy produktu pod nagłówkiem stron wejściowych z wyszukiwarki (#746). Zawsze widoczne.
 * Gdy stoi tuż pod `<header>` (huby), dosuwa się do niego (12 px zamiast 24 px) — należy do nagłówka, nie „pływa” przed treścią (#979).
 */
export function FreeNote() {
  return <p className="text-sm text-muted [header+&]:-mt-3">{t("site.freeNote")}</p>;
}
