import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { BackToMore } from "@/components/plan/BackToMore";
import { HubHeader } from "@/components/ui/HubHeader";
import { PANEL_STACK } from "@/components/ui/layout";

type PanelPageProps = {
  title: string;
  /** One short sentence — only when the title is not enough. */
  lead?: string;
  /** Screen action on the right of the title. */
  action?: ReactNode;
  /** Rich sub-line for detail screens (date · sport · place); replaces `lead`. */
  meta?: ReactNode;
  /** Back link of a detail screen (to its list). Not for screens under "More" — use `backToMore` there. */
  back?: { href: string; label: string };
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
export function PanelPage({ title, lead, meta, action, back, backToMore = false, motif, children }: PanelPageProps) {
  return (
    <div className={`${PANEL_STACK} min-w-0 flex-1`}>
      {backToMore ? <BackToMore /> : null}
      {back ? (
        <Link href={back.href} className="-my-2 flex min-h-10 pointer-coarse:min-h-11 w-fit items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          <Icon name="arrowLeft" size={18} />
          {back.label}
        </Link>
      ) : null}
      <HubHeader title={title} lead={lead} meta={meta} action={action} motif={motif} />
      {children}
    </div>
  );
}
