import type { ReactNode } from "react";
import { HubHeader } from "./HubHeader";

type PageHeaderProps = {
  title: string;
  /** Jedno krótkie zdanie — tylko gdy tytuł nie wystarcza. */
  lead?: string;
  /** Akcja ekranu po prawej (np. „Dodaj”). */
  action?: ReactNode;
};

/** Nagłówek ekranu — cienka nakładka na `HubHeader` (bez pola wyszukiwania). */
export function PageHeader({ title, lead, action }: PageHeaderProps) {
  return <HubHeader title={title} lead={lead} action={action} />;
}
