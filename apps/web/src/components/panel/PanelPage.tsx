import type { ReactNode } from "react";
import { BackToMore } from "@/components/plan/BackToMore";
import { HubHeader } from "@/components/ui/HubHeader";
import { PANEL_STACK } from "@/components/ui/layout";

type PanelPageProps = {
  title: string;
  /** One short sentence — only when the title is not enough. */
  lead?: string;
  /** Screen action on the right of the title. */
  action?: ReactNode;
  /** Show the phone "back to More" link (only renders on screens that live under "More"). */
  backToMore?: boolean;
  /** Route-line motif under the header (UX decision 13: at most one per screen). */
  motif?: number;
  children: ReactNode;
};

/**
 * Page template for `/app/*` (UX direction §5.4): optional back link, `HubHeader`, then the screen on one rhythm.
 * Pages pass their screen as children; they do not assemble header and spacing themselves.
 */
export function PanelPage({ title, lead, action, backToMore = false, motif, children }: PanelPageProps) {
  return (
    <div className={`${PANEL_STACK} min-w-0 flex-1`}>
      {backToMore ? <BackToMore /> : null}
      <HubHeader title={title} lead={lead} action={action} motif={motif} />
      {children}
    </div>
  );
}
