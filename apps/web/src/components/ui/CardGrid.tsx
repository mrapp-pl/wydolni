import type { ReactNode } from "react";

/** List of cards: 1 column on phone, 2 from `sm`, 3 from `wide`; 12 px gaps. Items are `<li>`s so assistive tech announces the count. */
export function CardGrid({ children, "aria-label": ariaLabel }: { children: ReactNode; "aria-label"?: string }) {
  return (
    <ul aria-label={ariaLabel} className="grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 wide:grid-cols-3">
      {children}
    </ul>
  );
}

export function CardGridItem({ children }: { children: ReactNode }) {
  return <li className="flex flex-col [&>*]:flex-1">{children}</li>;
}
