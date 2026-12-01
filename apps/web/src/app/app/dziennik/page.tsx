import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { JournalScreen } from "@/components/journal/JournalScreen";

export const metadata: Metadata = { title: t("panel.journal.title") };

// Dane dziennika leżą w urządzeniu (tryb lokalny) — ekran jest komponentem klienckim.
export default function JournalPage() {
  return <JournalScreen />;
}
