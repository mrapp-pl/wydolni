// Motyw web: jasny / ciemny / systemowy. Kolory już obsługują `data-theme` na <html> (packages/ui-tokens/src/css.ts),
// tu tylko zapis wyboru w localStorage i ustawienie atrybutu. Klucz ma prefiks `wydolni:`, więc
// „Usuń wszystkie dane” (@wydolni/data/account) czyści też wybór motywu.

export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "wydolni:theme";

/** Skrypt w <head> (przed malowaniem strony), żeby zapisany motyw nie mignął jasnym. */
export const themeInitScript = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export function readTheme(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

/** Ustawia atrybut na <html> i zapisuje wybór („systemowy” = brak atrybutu i brak klucza). */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  try {
    if (choice === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // zablokowany storage — motyw działa do odświeżenia strony
  }
}
