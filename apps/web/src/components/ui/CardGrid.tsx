import type { ReactNode } from "react";

/** List of cards: 1 column on phone (`twoUpOnPhone`: 2), 2 from `sm`, 3 from `wide`; 12 px gaps. Items are `<li>`s so assistive tech announces the count. */
export function CardGrid({ children, "aria-label": ariaLabel, twoUpOnPhone = false }: { children: ReactNode; "aria-label"?: string; twoUpOnPhone?: boolean }) {
  return (
    <ul aria-label={ariaLabel} className={`grid list-none gap-3 p-0 sm:grid-cols-2 wide:grid-cols-3 ${twoUpOnPhone ? "grid-cols-2" : "grid-cols-1"}`}>
      {children}
    </ul>
  );
}

/** `fillRow` makes an odd last item span two columns (`"sm"`: only from the `sm` breakpoint, for grids that are one column on a phone), so a 2- or 3-column grid has no orphan cell. `searchText` opts the item into `SearchField` filtering (becomes `data-search-text`). */
export function CardGridItem({ children, searchText, fillRow = false }: { children: ReactNode; searchText?: string; fillRow?: boolean | "sm" }) {
  // `"sm"`: for one-column-on-phone grids — spanning from the phone would add an implicit column there.
  const span = fillRow === "sm" ? " sm:col-span-2" : fillRow ? " col-span-2" : "";
  return <li data-search-text={searchText} className={`flex flex-col [&>*]:flex-1${span}`}>{children}</li>;
}
