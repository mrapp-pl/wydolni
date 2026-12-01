import type { AnchorHTMLAttributes } from "react";
import { t } from "@wydolni/ui-tokens/i18n";

/** Link zewnętrzny w nowej karcie. Czytnik ekranu dostaje informację o nowej karcie (WCAG 3.2.5), bezpieczne `rel`. */
export function ExternalLink({ children, ...props }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "target" | "rel"> & { href: string }) {
  return (
    <a {...props} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> {t("common.newTab")}</span>
    </a>
  );
}
