import type { Href } from "expo-router";
import type { UnitCategory } from "@wydolni/core/catalog";

// Katalog w aplikacji: lista w „Więcej” (wiecej/katalog), jednostka w głównym Stacku (katalog/[kod]) —
// dzięki temu z karty dnia planu „wstecz” wraca do planu, a z listy do listy.

export const CATEGORY_ORDER: readonly UnitCategory[] = ["E", "P", "V", "S", "K", "D", "G"];

/** Ekran jednostki; kod małymi literami jak na stronie WWW (/katalog/p3). */
export const unitHref = (code: string): Href => ({ pathname: "/katalog/[kod]", params: { kod: code.toLowerCase() } });
