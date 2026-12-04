import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div"> & {
  /** Element HTML karty. `div` — gdy karta jest grupą w `<dl>` (wewnątrz listy definicji `<section>` jest błędem dostępności). `nav`/`aside` — gdy karta sama jest landmarkiem. */
  as?: "section" | "div" | "nav" | "aside";
  /** Bez wewnętrznego odstępu: zawartość (lista wierszy, siatka) dochodzi do krawędzi, a karta przycina rogi. */
  flush?: boolean;
};

/** Wspólna powierzchnia karty (jedno miejsce na promień, linię i tło). */
export const CARD_SURFACE = "rounded-card border border-line bg-surface";

/** Panel na tle strony: jedna lekka linia, bez cienia. Nie zagnieżdżaj kart w kartach — wewnątrz używaj odstępów i linii. */
export function Card({ className, as: Tag = "section", flush, ...props }: CardProps) {
  return (
    <Tag
      className={[CARD_SURFACE, flush ? "overflow-hidden" : "p-4 sm:p-5", className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}
