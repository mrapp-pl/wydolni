// Moduły aplikacji (bieganie, żywienie, siłownia, prowadzenie podopiecznych) — czysta logika wyboru.
// Wybór modułów tylko chowa pozycje menu; żadne dane nie są kasowane (docs/plans/strength-training.md §5).

export const APP_MODULES = ["running", "nutrition", "strength", "coach"] as const;
export type AppModule = (typeof APP_MODULES)[number];

export type ModuleUserType = "runner" | "lifestyle" | "both";

const isModule = (value: unknown): value is AppModule => typeof value === "string" && (APP_MODULES as readonly string[]).includes(value);

/** Moduły podpowiadane z dotychczasowego trybu konta; siłownia i podopieczni zawsze wyłączone, dopóki ktoś ich nie wybierze. */
export function defaultModules(type: ModuleUserType | null | undefined): AppModule[] {
  if (type === "runner") return ["running"];
  if (type === "lifestyle") return ["nutrition"];
  return ["running", "nutrition"];
}

/** Czyści dane z zewnątrz (localStorage, profil): tylko znane moduły, bez powtórzeń, w stałej kolejności. `null` = jeszcze nie wybrano. */
export function normalizeModules(value: unknown): AppModule[] | null {
  if (!Array.isArray(value)) return null;
  const picked = new Set(value.filter(isModule));
  return APP_MODULES.filter((m) => picked.has(m));
}

/** Przełącza jeden moduł; zwraca nową listę w stałej kolejności. */
export function toggleModule(current: readonly AppModule[], module: AppModule, on: boolean): AppModule[] {
  const picked = new Set(current);
  if (on) picked.add(module);
  else picked.delete(module);
  return APP_MODULES.filter((m) => picked.has(m));
}

/** Czy punkt wejścia modułu (karta, link, wpis menu) ma być widoczny. Brak wyboru (`null`) = moduł siłowy i podopieczni wyłączeni. */
export function isModuleOn(modules: readonly AppModule[] | null | undefined, module: AppModule): boolean {
  return modules != null && modules.includes(module);
}

/**
 * Is strength part of this person's app: their own module choice, or a plan a coach wrote for them? The one rule for
 * menus, screens and day targets on the web and on the phone, so both count the same session in the same calories.
 */
export function isStrengthOn(modules: readonly AppModule[] | null | undefined, programFromCoach: boolean): boolean {
  return programFromCoach || isModuleOn(modules, "strength");
}

/** Moduły, które realnie obowiązują: wybór użytkownika albo (bez wyboru) podpowiedź z trybu konta. */
export function effectiveModules(chosen: readonly AppModule[] | null | undefined, type: ModuleUserType | null | undefined): AppModule[] {
  return chosen ? [...chosen] : defaultModules(type);
}

/** Czy pozycja menu należąca do modułu ma być widoczna (pozycje bez modułu są zawsze widoczne). */
export function isModuleVisible(modules: readonly AppModule[], module: AppModule | undefined): boolean {
  return module === undefined || modules.includes(module);
}
