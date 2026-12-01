// Linki do Dokumentów (stopka, Ustawienia, zgody) — bez dostępu do plików, więc działa też w komponentach klienckich.
// Treść i wersje: @wydolni/core/legal-documents; strony: app/(public)/<ścieżka>/page.tsx (lib/legal.ts).

import { todayLocal } from "@wydolni/core/calendar";
import { getLegalDocument, LEGAL_DOCUMENTS, type LegalDocumentId } from "@wydolni/core/legal-documents";
import type { MessageKey } from "@wydolni/ui-tokens/i18n";

export const legalTitleKey = (id: LegalDocumentId) => `legal.documents.${id}.title` as MessageKey;
export const legalLeadKey = (id: LegalDocumentId) => `legal.documents.${id}.lead` as MessageKey;
export const legalPath = (id: LegalDocumentId) => getLegalDocument(id).path;

/** Dokumenty w kolejności rejestru: stopka, Ustawienia → Dokumenty. */
export const legalNav = LEGAL_DOCUMENTS.map((doc) => ({ id: doc.id, href: doc.path, label: legalTitleKey(doc.id) }));

/** Kotwica Polityki prywatności z opisem cookies (§ 18). */
export const COOKIES_POLICY_HREF = `${legalPath("privacy_policy")}#18-pliki-cookies-i-pamiec-urzadzenia`;

/** „2026-11-02” albo chwila ISO → „2 listopada 2026” (dzień liczony w Europe/Warsaw). */
export function formatLegalDate(value: string): string {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayLocal(new Date(value));
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y as number, (m as number) - 1, d as number)),
  );
}
