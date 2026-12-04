// Favourite calculators: ids only, kept in this browser (localStorage), never sent anywhere. Pure logic: @wydolni/core/calc-favourites.
import { parseFavourites, toggleFavourite } from "@wydolni/core/calc-favourites";

export const FAVOURITES_KEY = "wydolni.calc.favourites";
export const FAVOURITES_EVENT = "wydolni:calc-favourites";

export function readFavouritesRaw(): string | null {
  try {
    return window.localStorage.getItem(FAVOURITES_KEY);
  } catch {
    return null;
  }
}

export function subscribeFavourites(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(FAVOURITES_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(FAVOURITES_EVENT, onChange);
  };
}

export function saveToggledFavourite(id: string, known: ReadonlySet<string>): void {
  try {
    const next = toggleFavourite(parseFavourites(window.localStorage.getItem(FAVOURITES_KEY), known), id, known);
    window.localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FAVOURITES_EVENT));
  } catch {
    /* storage unavailable (private mode): nothing to remember */
  }
}
