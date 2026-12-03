import type { ReactNode } from "react";

/** List of cards: 1 column on phone, 2 from `sm`, 3 from `wide`; 12 px gaps. Items are `<li>`s so assistive tech announces the count. */
export function CardGrid({ children, "aria-label": ariaLabel }: { children: ReactNode; "aria-label"?: string }) {
  return (
    <ul aria-label={ariaLabel} className="grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 wide:grid-cols-3">
      {children}
    </ul>
  );
}

/** `searchText` opts the item into `SearchField` filtering (becomes `data-search-text`). */
export function CardGridItem({ children, searchText }: { children: ReactNode; searchText?: string }) {
  return <li data-search-text={searchText} className="flex flex-col [&>*]:flex-1">{children}</li>;
}
