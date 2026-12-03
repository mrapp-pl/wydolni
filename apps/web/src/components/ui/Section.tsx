import type { ReactNode } from "react";
import { H2_CLASS, LEAD_CLASS, LIST_STACK } from "./layout";

/** Page block: H2 (`lg` semibold) + optional one-line lead and action, then content on the 12 px list gap. */
export function Section({ title, lead, action, children }: { title: string; lead?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className={H2_CLASS}>{title}</h2>
          {lead ? <p className={LEAD_CLASS}>{lead}</p> : null}
        </div>
        {action}
      </div>
      <div className={LIST_STACK}>{children}</div>
    </section>
  );
}
