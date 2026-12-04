import type { ReactNode } from "react";
import type { FeaturedExampleId } from "@wydolni/core/calc-examples";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";
import { BigNumber } from "@/components/ui/BigNumber";
import { Icon } from "@/components/ui/Icon";
import { RouteLine } from "@/components/ui/RouteLine";

// Prezentacja wyników: liczby zawsze `font-numeric`, kolor neutralny (kolor tylko ze znaczeniem).

/**
 * Główny wynik: jedna duża liczba z etykietą (40–72 px, tabularna), jednostka przygaszona obok, kontekst pod spodem,
 * pod całością cienka linia profilu trasy (motyw marki, jedna na wynik). Długie wartości tekstowe (> 9 znaków)
 * dostają mniejszy rozmiar, żeby nie zawijały się na telefonie.
 */
export function ResultHero({ label, value, unit, note }: { label: string; value: string; unit?: string; note?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p>
        <BigNumber value={value} unit={unit} size={value.length > 9 ? "card" : "hero"} />
      </p>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
      <RouteLine seed={1} className="mt-1 max-w-sm" />
    </div>
  );
}

/** Lista „etykieta — wartość”. */
export function ResultList({ items }: { items: { label: string; value: string; unit?: string }[] }) {
  return (
    <dl className="flex flex-col">
      {items.map((item, i) => (
        <div key={`${item.label}-${i}`} className="flex items-baseline justify-between gap-3 border-b border-line py-2">
          <dt className="text-md text-muted">{item.label}</dt>
          <dd className="font-numeric text-lg font-semibold whitespace-nowrap text-ink">
            {item.value}
            {item.unit ? <span className="ml-1 text-md font-medium text-muted">{item.unit}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type Column = { label: string; numeric?: boolean; /** ukryj na wąskim ekranie (szczegóły) */ wideOnly?: boolean };

/** Tabela wyników; kolumny liczbowe wyrównane do prawej. Na wąskim ekranie przewija się sama tabela, nie strona. */
export function ResultTable({ columns, rows, caption, label }: { columns: Column[]; rows: ReactNode[][]; caption?: string; /** nazwa regionu przewijania, gdy nie ma widocznego podpisu (caption) */ label?: string }) {
  const regionName = caption ?? label;
  return (
    <div className="-mx-1 overflow-x-auto px-1" {...(regionName ? { role: "region", tabIndex: 0, "aria-label": regionName } : {})}>
      <table className="w-full border-collapse text-md">
        {caption ? (
          <caption className="mb-2 text-left text-md font-semibold text-ink">{caption}</caption>
        ) : label ? (
          <caption className="sr-only">{label}</caption>
        ) : null}
        <thead>
          <tr className="border-b border-line">
            {columns.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={[
                  "py-2 pr-3 text-sm font-medium whitespace-nowrap text-muted last:pr-0",
                  column.numeric ? "text-right" : "text-left",
                  column.wideOnly ? "hidden sm:table-cell" : "",
                ].join(" ")}
              >
                {column.label || <span className="sr-only">{t("calc.common.column")}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line last:border-b-0">
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={[
                    "py-2 pr-3 align-top last:pr-0",
                    columns[j]?.numeric ? "font-numeric text-right whitespace-nowrap text-ink" : "text-ink",
                    columns[j]?.wideOnly ? "hidden sm:table-cell" : "",
                  ].join(" ")}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Pusty stan wyniku: jedno zdanie, bez przykładowych liczb. */
export function ResultEmpty({ text, example }: { text: string; example?: { id: FeaturedExampleId; value: string | null } }) {
  const value = example?.value ?? null;
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-3 py-4 md:items-center md:text-center">
      <Icon name="calculators" size={22} className="text-muted" />
      <p className="max-w-prose text-sm text-muted">{text}</p>
      {example && value !== null ? (
        <div className="flex flex-col gap-1 rounded-card bg-zebra px-4 py-3 md:items-center">
          <p className="text-xs font-medium text-muted">
            {`${t("calc.hub.exampleLabel")}: ${t(`calc.hub.featured.${example.id}.example`)}`}
          </p>
          <BigNumber value={value} unit={t(`calc.hub.featured.${example.id}.unit`) || undefined} />
        </div>
      ) : null}
    </div>
  );
}

/** Uwaga do wyniku (np. dane spoza zakresu). Kolor ostrzeżenia tylko tu, bo niesie znaczenie. */
export function ResultNote({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "warn" }) {
  return (
    <p className={["rounded-control px-3 py-2 text-sm", tone === "warn" ? "bg-warn-soft text-warn" : "bg-zebra text-muted"].join(" ")}>
      {children}
    </p>
  );
}
