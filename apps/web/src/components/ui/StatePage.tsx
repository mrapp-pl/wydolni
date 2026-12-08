import type { ReactNode } from "react";
import { TrackLanes } from "./TrackLanes";
import { H1_CLASS } from "./layout";

type StatePageProps = {
  title: string;
  lead?: ReactNode;
  /** Large decorative mark above the title (e.g. "404"); hidden from assistive tech — the title carries the meaning. */
  mark?: string;
  /** Actions row (buttons / links). */
  actions?: ReactNode;
  /** Extra content under the actions (search, see-also links, hints). */
  children?: ReactNode;
  /** Announce at once (error screens). */
  alert?: boolean;
  lanes?: number;
};

/**
 * Layout template for "state" screens (404, error, offline): track-lane motif, accent rule, one `h1`,
 * one sentence, one primary action. Keeps these screens visually identical across the app.
 */
export function StatePage({ title, lead, mark, actions, children, alert = false, lanes = 6 }: StatePageProps) {
  return (
    <section role={alert ? "alert" : undefined} className="flex flex-col gap-4 py-4 sm:py-8">
      <div className={`relative isolate overflow-hidden ${mark ? "" : "py-6"}`}>
        <TrackLanes lanes={lanes} className="absolute inset-0 -z-10 h-full w-full print:hidden" />
        {mark ? (
          <p aria-hidden="true" className="font-numeric text-[4.5rem] leading-none font-bold text-ink sm:text-[7rem]">
            {mark}
          </p>
        ) : null}
        <span aria-hidden="true" className={`block h-1 w-16 rounded-pill bg-accent ${mark ? "mt-2" : ""}`} />
      </div>
      <h1 className={H1_CLASS}>{title}</h1>
      {lead ? <p className="max-w-prose text-md text-muted">{lead}</p> : null}
      {actions ? <div className="flex flex-wrap gap-3 pt-2">{actions}</div> : null}
      {children}
    </section>
  );
}
