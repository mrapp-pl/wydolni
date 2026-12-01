import type { ReactNode } from "react";

/**
 * Pozioma przewijalna tabela: region z fokusem i nazwą, żeby dało się ją przewinąć klawiaturą
 * (strzałki) i żeby czytnik ekranu wiedział, co przewija.
 */
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="region" tabIndex={0} aria-label={label} className={["overflow-x-auto", className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
