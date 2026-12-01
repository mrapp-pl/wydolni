import { Platform, type KeyboardTypeOptions } from "react-native";

/**
 * Pola z cyframi i znakami „-” / „:” (data RRRR-MM-DD, godzina gg:mm). iOS ma klawiaturę cyfr z interpunkcją;
 * Android nie ma takiej, a `decimal-pad` nie ma „-” ani „:”, więc zostaje klawiatura domyślna.
 */
export const DIGITS_WITH_PUNCTUATION: KeyboardTypeOptions = Platform.OS === "ios" ? "numbers-and-punctuation" : "default";
