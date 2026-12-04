import type { ReactNode } from "react";
import { nbspPl } from "@wydolni/core/text";
import { H1_CLASS, LEAD_CLASS } from "./layout";
import { RouteLine } from "./RouteLine";

type HubHeaderProps = {
  title: string;
  /** One short sentence — only when the title is not enough. */
  lead?: string;
  /** Screen action on the right (e.g. "Add"). */
  action?: ReactNode;
  /** Optional search field rendered under the title block (full width). */
  search?: ReactNode;
  /** Brand route line under the title block (UX decision 13: one per hub header). The number picks the profile. */
  motif?: number;
};

/** Page header: H1 + one-line lead (`md`, muted) + optional action and search slot. */
export function HubHeader({ title, lead, action, search, motif }: HubHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className={H1_CLASS}>{title}</h1>
          {lead ? <p className={LEAD_CLASS}>{nbspPl(lead)}</p> : null}
        </div>
        {action}
      </div>
      {motif === undefined ? null : <RouteLine seed={motif} className="max-w-sm" />}
      {search}
    </header>
  );
}
