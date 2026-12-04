/**
 * Klasy dla karty z jednym linkiem w tytule: link rozciąga się na całą kartę (stretched link),
 * więc na telefonie celem dotyku jest cała karta, a nie ~18 px linia tytułu (WCAG 2.5.8).
 * Użycie: `<Card className={CARD_LINKED}>` + `<Link className={CARD_LINK}>` w tytule. Karta ma mieć tylko ten jeden link.
 */
/** Pressed feedback on touch: the whole card is the tap target, so tint it while its link is pressed. */
export const CARD_LINKED = "relative hover:border-accent pointer-coarse:has-[a:active]:bg-lane";

/** Pressed feedback for bottom-nav tabs on touch (no layout shift: colour only). */
export const TAB_PRESSED = "pointer-coarse:active:bg-lane";
export const CARD_LINK = "underline-offset-2 hover:underline after:absolute after:inset-0 after:rounded-card after:content-['']";

/** Link w tekście strony publicznej z celem dotyku ≥ 40 px (44 px na telefonie). Jedna klasa zamiast kopii w stronach. */
export const INLINE_LINK = "inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11";
