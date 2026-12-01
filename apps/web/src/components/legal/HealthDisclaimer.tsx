import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Icon } from "@/components/ui/Icon";
import { legalPath } from "@/lib/legal-links";

/** Rodzaje krótkich zastrzeżeń — brzmienie z Zastrzeżeń zdrowotnych § 11 (`legal.health.*`). */
export type HealthDisclaimerKind = "general" | "stop" | "recovery" | "nutrition" | "forecast" | "advanced_unit" | "minor_reduction";

/**
 * Krótkie zastrzeżenie zdrowotne z linkiem do pełnych Zastrzeżeń (/zastrzezenia). Neutralne (informacja, nie alarm):
 * ikona „i”, tło `zebra`. Działa w komponentach serwerowych i klienckich (bez stanu).
 * Gdzie: kalkulatory i plan → general, dzień startu → stop, regeneracja → recovery, żywienie → nutrition, prognozy → forecast.
 */
export function HealthDisclaimer({ kind = "general", className }: { kind?: HealthDisclaimerKind; className?: string }) {
  return (
    <aside
      aria-label={t("legal.health.more")}
      className={["flex gap-3 rounded-control border-l-4 border-muted bg-zebra px-4 py-3 text-sm text-ink", className].filter(Boolean).join(" ")}
    >
      <Icon name="info" size={18} className="mt-0.5 shrink-0 text-muted" />
      <p>
        {t(`legal.health.${kind}`)}{" "}
        <Link href={legalPath("health_disclaimer")} className="whitespace-nowrap font-medium text-accent underline underline-offset-2">
          {t("legal.health.more")}
        </Link>
      </p>
    </aside>
  );
}
