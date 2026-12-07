import type { ReactNode } from "react";
import { Card } from "./Card";
import { ScrollRegion } from "./ScrollRegion";

export type DataTableRow = {
  /** Stable React key (for example the source value of the row). */
  key: string | number;
  /** One cell per header; the first cell is rendered as the row header (`th scope="row"`). */
  cells: ReactNode[];
};

/**
 * Shared reference table (pace tables, plan tables, guide tables): card surface, keyboard-scrollable region,
 * visible caption, column headers and a bold row header in the first column. Numbers use tabular figures.
 * One place for spacing and lines, so tables look the same on every page. Texts come in through props
 * (translation files), never from here.
 */
export function DataTable({
  caption,
  headers,
  rows,
  className,
}: {
  caption: string;
  headers: string[];
  rows: DataTableRow[];
  className?: string;
}) {
  const last = headers.length - 1;
  return (
    <Card className={className}>
      <ScrollRegion label={caption}>
        <table className="w-full text-md">
          <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-left text-sm text-muted">
              {headers.map((h, i) => (
                <th key={`${i}-${h}`} scope="col" className={`py-2 font-medium ${i < last ? "pr-3" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-line last:border-0">
                {row.cells.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className={`py-2 tabular-nums text-ink ${i < last ? "pr-3" : ""}`}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
    </Card>
  );
}
