// Wspólne tokeny wyglądu dla web (CSS variables, generowane przez ./css.ts) i mobile (StyleSheet).
// Paleta „Leśna” (decyzja 2026-11-02, docs/design/IDENTYFIKACJA.md): płasko jak w Stravie — ciepły papier,
// prawie czarny tusz i JEDEN kolor sygnałowy (leśna zieleń). Kolor niesie znaczenie, liczby zostają neutralne.
// „ok” to ta sama zieleń co marka, więc stan „w porządku” zawsze ma też ikonę lub tekst (nie sam kolor).

export { contrastRatio, relativeLuminance } from "./contrast";

/** Jedna rodzina (jak w Stravie): Figtree. Liczby to ten sam font z cyframi tabelarycznymi (tnum). */
export const fonts = {
  body: "Figtree",
  numeric: "Figtree",
} as const;

/** Wagi używane w aplikacji. Inne wagi nie są ładowane (web: next/font, mobile: expo-font). */
export const fontWeight = { regular: 400, medium: 500, semibold: 600, bold: 700 } as const;
export type FontWeight = keyof typeof fontWeight;

/**
 * Nazwy rodzin na mobile: każda waga to osobny plik z @expo-google-fonts, ładowany pod tą nazwą
 * (useFonts w apps/mobile/src/app/_layout.tsx). Liczby: ta sama rodzina + fontVariant tabular-nums.
 */
export const nativeFontFamily = {
  body: {
    regular: "Figtree_400Regular",
    medium: "Figtree_500Medium",
    semibold: "Figtree_600SemiBold",
    bold: "Figtree_700Bold",
  },
  numeric: {
    regular: "Figtree_500Medium",
    medium: "Figtree_500Medium",
    semibold: "Figtree_600SemiBold",
    bold: "Figtree_700Bold",
  },
} as const satisfies Record<keyof typeof fonts, Record<FontWeight, string>>;

/**
 * Skala rozmiarów pisma w px — sześć stopni. „Kokpit” (2026-11-09) jest gęstszy niż pierwsza wersja:
 * tekst główny 15, pomocniczy 14, `xs` tylko na etykiety kafli i osi. Hierarchię buduj wagą i kolorem
 * `muted`, nie kolejnymi rozmiarami.
 */
export const fontSize = { xs: 12, sm: 14, md: 15, lg: 18, xl: 24, xxl: 32 } as const;
export const lineHeight = { xs: 16, sm: 20, md: 22, lg: 24, xl: 30, xxl: 38 } as const;
export type FontSize = keyof typeof fontSize;

/** Gotowe style tekstu. `numeric: true` = cyfry tabelaryczne (kolumny temp i czasów się nie „tańczą”). */
export const textStyles = {
  caption: { size: "sm", weight: "medium", numeric: false },
  body: { size: "md", weight: "regular", numeric: false },
  label: { size: "md", weight: "semibold", numeric: false },
  title: { size: "lg", weight: "semibold", numeric: false },
  heading: { size: "xl", weight: "bold", numeric: false },
  display: { size: "xxl", weight: "bold", numeric: false },
  number: { size: "md", weight: "semibold", numeric: true },
  numberLarge: { size: "xxl", weight: "semibold", numeric: true },
} as const satisfies Record<string, { size: FontSize; weight: FontWeight; numeric: boolean }>;
export type TextStyleName = keyof typeof textStyles;

/** Style tytułów i nagłówków: w aplikacji mobilnej czytnik ekranu ma je ogłaszać jako nagłówki (nawigacja po nagłówkach). */
export function isHeadingStyle(name: TextStyleName): boolean {
  return name === "title" || name === "heading" || name === "display";
}

/**
 * Kolory obszarów („kokpit”, decyzja właściciela 2026-11-09): każdy obszar życia ma swój kolor, żeby na pulpicie
 * od razu było widać, co jest czym. `move` = ruch (bieganie, kroki) i jest tą samą zielenią co marka;
 * `food` = żywienie, `body` = waga i ciało, `rest` = sen i regeneracja.
 * Zasady: kolor obszaru niosą ZNAKI (pierścień, słupek, tło ikony) — tekst i liczby zostają w `ink`/`muted`;
 * obok koloru zawsze jest ikona i nazwa, więc kolor nie jest jedynym nośnikiem. `…Soft` to tor pod wypełnieniem.
 * Zestawy sprawdzone walidatorem palet (wszystkie pary, daltonizm ΔE ≥ 8, kontrast z kartą ≥ 3:1) — w ciemnym
 * błękit jest celowo jaśniejszy od fioletu, bo to jasność rozdziela tę parę przy daltonizmie.
 */
const domainColors = {
  light: {
    move: "#0A7D4F",
    moveSoft: "#EAF6EF",
    food: "#D27908",
    foodSoft: "#FBF1E0",
    body: "#129FD3",
    bodySoft: "#E3F4FB",
    rest: "#7244C5",
    restSoft: "#F0EAFB",
  },
  dark: {
    move: "#3DD68C",
    moveSoft: "#13291E",
    food: "#D9731F",
    foodSoft: "#35210D",
    body: "#65B0F9",
    bodySoft: "#12283B",
    rest: "#9166E0",
    restSoft: "#241C3D",
  },
} as const;

export type Domain = "move" | "food" | "body" | "rest";
export const DOMAINS: readonly Domain[] = ["move", "food", "body", "rest"];

export const colors = {
  light: {
    bg: "#F7F6F1",
    surface: "#FFFFFF",
    ink: "#151A16",
    muted: "#5E655F",
    line: "#E0E2DC",
    /** Obrys pól formularzy: ≥ 3:1 z `surface` i `bg` (WCAG 1.4.11). Karty i separatory zostają na `line`. */
    lineStrong: "#80867F",
    accent: "#0A7D4F",
    accentSoft: "#EAF6EF",
    onAccent: "#FFFFFF",
    ok: "#0A7D4F",
    okSoft: "#EAF6EF",
    warn: "#9A6100",
    warnSoft: "#FBF0D9",
    bad: "#B42318",
    badSoft: "#FCE7E4",
    zebra: "#FAFAF7",
    lane: "#ECEDE7",
    ...domainColors.light,
  },
  dark: {
    bg: "#0E1411",
    surface: "#161D19",
    ink: "#ECEFEA",
    muted: "#9AA39C",
    line: "#27302A",
    lineStrong: "#68726B",
    accent: "#3DD68C",
    accentSoft: "#13291E",
    onAccent: "#0E1411",
    ok: "#3DD68C",
    okSoft: "#13291E",
    warn: "#E8B34A",
    warnSoft: "#33280F",
    bad: "#FF8577",
    badSoft: "#3B1D19",
    zebra: "#121915",
    lane: "#212A24",
    ...domainColors.dark,
  },
} as const;

export type ColorScheme = keyof typeof colors;
export type ColorToken = keyof (typeof colors)["light"];
export type Palette = Record<ColorToken, string>;

/** Promienie: pola 8, kafle i karty 14, arkusze 16; przyciski i plakietki to pigułki (`pill`). */
export const radius = { control: 8, card: 14, sheet: 16, pill: 999 } as const;

/** Skala odstępów w px (wielokrotności 4 — na web odpowiadają klasom Tailwinda p-1 … p-12). */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

/** Obramowania: jedna lekka linia w kolorze `line`, bez cieni. */
export const borderWidth = { hairline: 1, focus: 2 } as const;

/** Wymiary układu w px. */
export const layout = {
  /** Najwęższy obsługiwany ekran — 320 px (WCAG 1.4.10 Reflow: powiększenie 400%), bez poziomego przewijania. */
  minWidth: 320,
  /** Maksymalna szerokość treści na web. */
  content: 1120,
  /** Szerokość tekstu do czytania (opisy, blog). */
  prose: 680,
  /** Boczne menu panelu na web (od breakpointu `wide`). */
  sidebar: 216,
  /** Minimalny obszar dotyku (WCAG 2.5.8 / wytyczne iOS i Androida). */
  touch: 44,
  /** Od tej szerokości panel web pokazuje boczne menu zamiast dolnych zakładek. */
  wide: 900,
} as const;
