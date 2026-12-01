/**
 * Klasy dla karty z jednym linkiem w tytule: link rozciąga się na całą kartę (stretched link),
 * więc na telefonie celem dotyku jest cała karta, a nie ~18 px linia tytułu (WCAG 2.5.8).
 * Użycie: `<Card className={CARD_LINKED}>` + `<Link className={CARD_LINK}>` w tytule. Karta ma mieć tylko ten jeden link.
 */
export const CARD_LINKED = "relative hover:border-accent";
export const CARD_LINK = "underline-offset-2 hover:underline after:absolute after:inset-0 after:rounded-card after:content-['']";
