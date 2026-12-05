import type { ReactNode } from "react";
import { ABOVE_BOTTOM_NAV } from "./layout";

/**
 * Primary action of a long form. On a phone it stays pinned just above the bottom navigation while the inputs scroll
 * (thumb reach, no hunting for the button after a keyboard); from `wide` up it is a normal block at the end of the form.
 * Put exactly one primary button inside.
 */
export function StickyAction({ children }: { children: ReactNode }) {
  return (
    <div data-sticky-action className={`sticky [body[data-peek-bar]_&]:static ${ABOVE_BOTTOM_NAV} z-10 rounded-control border border-line bg-surface/95 p-2 shadow-sm backdrop-blur-sm wide:static wide:border-0 wide:bg-transparent wide:p-0 wide:shadow-none wide:backdrop-blur-none`}>
      {children}
    </div>
  );
}
