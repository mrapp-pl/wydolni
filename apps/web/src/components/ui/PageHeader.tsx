import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  /** Jedno krótkie zdanie — tylko gdy tytuł nie wystarcza. */
  lead?: string;
  /** Akcja ekranu po prawej (np. „Dodaj”). */
  action?: ReactNode;
};

export function PageHeader({ title, lead, action }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-xl font-bold text-ink [overflow-wrap:anywhere]">{title}</h1>
        {lead ? <p className="max-w-prose text-sm text-muted">{lead}</p> : null}
      </div>
      {action}
    </header>
  );
}
