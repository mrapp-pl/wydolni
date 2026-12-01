import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div"> & {
  /** Element HTML karty. `div` — gdy karta jest grupą w `<dl>` (wewnątrz listy definicji `<section>` jest błędem dostępności). */
  as?: "section" | "div";
};

/** Panel na tle strony: jedna lekka linia, bez cienia. Nie zagnieżdżaj kart w kartach — wewnątrz używaj odstępów i linii. */
export function Card({ className, as: Tag = "section", ...props }: CardProps) {
  return (
    <Tag
      className={["rounded-card border border-line bg-surface p-4 sm:p-5", className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}
