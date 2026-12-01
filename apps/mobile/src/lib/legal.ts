// Dokumenty w aplikacji: pełna treść jest na stronie (wersja webowa, jedno źródło: docs/legal), otwierana
// w przeglądarce systemowej (expo-web-browser). Wersje i hashe: @wydolni/core/legal-documents.

import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { resolveSiteUrl } from "@wydolni/core/site";
import { todayLocal } from "@wydolni/core/calendar";
import { getLegalDocument, isLegalDraft, type LegalDocumentId } from "@wydolni/core/legal-documents";
import type { ConsentChannel } from "@wydolni/data/consents";

/** Adres Strony (bez ukośnika na końcu); w dev można wskazać lokalny serwer web. */
export const SITE_URL = resolveSiteUrl(process.env.EXPO_PUBLIC_SITE_URL);

export const legalUrl = (id: LegalDocumentId) => `${SITE_URL}${getLegalDocument(id).path}`;

/** Wersja robocza, dopóki `EXPO_PUBLIC_LEGAL_DOCS_FINAL` ≠ "true" albo dokument ma status szkicu (fail-closed). */
export const legalDraft = (id: LegalDocumentId) => isLegalDraft(getLegalDocument(id), process.env.EXPO_PUBLIC_LEGAL_DOCS_FINAL);

/** Otwiera Dokument na Stronie. Zwraca false, gdy przeglądarki nie udało się otworzyć. */
export async function openLegalDocument(id: LegalDocumentId): Promise<boolean> {
  try {
    await WebBrowser.openBrowserAsync(legalUrl(id));
    return true;
  } catch {
    return false;
  }
}

/** Kanał dowodu zgody (`consents.channel`). */
export const consentChannel = (): ConsentChannel => (Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web");

/** Chwila ISO → „2 listopada 2026” (dzień liczony w Europe/Warsaw). */
export function formatLegalDate(value: string): string {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayLocal(new Date(value));
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y as number, (m as number) - 1, d as number)),
  );
}
