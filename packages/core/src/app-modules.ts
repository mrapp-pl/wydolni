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

/** Moduły w użyciu: jawny wybór, a bez niego podpowiedź z trybu konta (siłownia i podopieczni tylko po jawnym wyborze). */
export function effectiveModules(chosen: readonly AppModule[] | null | undefined, type: ModuleUserType | null | undefined): AppModule[] {
  return chosen ? [...chosen] : defaultModules(type);
}

/** Menu: pozycja przypisana do modułu jest widoczna tylko, gdy moduł jest w użyciu (bez przypisania — zawsze). */
export function isModuleVisible(module: AppModule | undefined, modules: readonly AppModule[]): boolean {
  return module === undefined || modules.includes(module);
}

/** Zostawia pozycje menu widoczne przy wybranych modułach; kolejność bez zmian. */
export function filterItemsByModules<T extends { module?: AppModule }>(items: readonly T[], modules: readonly AppModule[]): T[] {
  return items.filter((item) => isModuleVisible(item.module, modules));
}
