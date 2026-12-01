import { t } from "@wydolni/ui-tokens/i18n";

/**
 * Znak Wydolni: litera W z punktem mety (źródło: docs/design/logo/wydolni-mark.svg).
 * Kolor znaku = `accent` (jasny/ciemny motyw z tokenów), napis w kolorze tuszu.
 */
export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <polyline
        points="6,18 18,48 32,26 46,48 54,26"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="15" r="6" fill="var(--accent)" />
    </svg>
  );
}

/** Znak + nazwa (do nagłówków). Nazwa jest tekstem, więc czytniki ekranu i wyszukiwarki ją widzą. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
      <LogoMark size={size} />
      {t("app.name")}
    </span>
  );
}
