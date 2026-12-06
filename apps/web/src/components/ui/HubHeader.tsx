import type { ReactNode } from "react";
import { nbspPl } from "@wydolni/core/text";
import { H1_CLASS, LEAD_CLASS } from "./layout";
import { RouteLine } from "./RouteLine";
import { TrackLanes } from "./TrackLanes";

type HubHeaderProps = {
  title: string;
  /** One short sentence — only when the title is not enough. */
  lead?: string;
  /** Rich sub-line (date · sport · place, countdown) for detail screens; replaces `lead`. */
  meta?: ReactNode;
  /** Screen action on the right (e.g. "Add"). */
  action?: ReactNode;
  /** Optional search field rendered under the title block (full width). */
  search?: ReactNode;
  /** Brand route line under the title block (UX decision 13: one per hub header). The number picks the profile. */
  motif?: number;
  /** Brand track lanes behind the header (decorative, hidden in print; a thin strip on phone). */
  decor?: boolean;
};

/** Page header: H1 + one-line lead (`md`, muted) + optional action and search slot. */
export function HubHeader({ title, lead, meta, action, search, motif, decor }: HubHeaderProps) {
  return (
    <header className={`flex flex-col gap-3 ${decor ? "relative isolate" : ""}`}>
      {decor ? <TrackLanes lanes={4} className="absolute inset-y-0 right-0 -z-10 h-full w-1/6 max-w-md opacity-25 [mask-image:linear-gradient(to_right,transparent,black_70%)] sm:w-2/5 sm:opacity-70 sm:[mask-image:linear-gradient(to_right,transparent,black_55%)] wide:w-3/5 wide:opacity-100 print:hidden" /> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className={H1_CLASS}>{title}</h1>
          {meta ? <div className={LEAD_CLASS}>{meta}</div> : lead ? <p className={LEAD_CLASS}>{nbspPl(lead)}</p> : null}
        </div>
        {action}
      </div>
      {motif === undefined ? null : <RouteLine seed={motif} className="mt-1 max-w-sm" />}
      {search}
    </header>
  );
}
