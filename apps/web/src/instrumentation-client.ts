// Kod uruchamiany w przeglądarce przed hydracją (konwencja Next.js 16). Tylko lekka osłona statystyk:
// nawigacja w aplikacji na stronę spoza publicznych (panel, logowanie, widżety) wstrzymuje Google Analytics,
// zanim zmieni się adres — GA nie zobaczy panelu nawet przez automatyczne zdarzenia historii przeglądarki.
import { gaGuardNavigation, type GaWindow } from "@/lib/google-analytics";

export function onRouterTransitionStart(url: string): void {
  try {
    gaGuardNavigation(url, window as unknown as GaWindow & { location: Location });
  } catch {
    // statystyki nigdy nie psują nawigacji
  }
}
