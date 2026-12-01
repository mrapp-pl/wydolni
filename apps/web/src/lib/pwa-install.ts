/** Czy to iPhone/iPad (także iPadOS podszywający się pod Maca przez ekran dotykowy). */
export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export type InstallMode = "hidden" | "prompt" | "ios";

/** Jaką wersję karty pokazać: nic (już zainstalowana / brak obsługi), natywne okno albo instrukcja iOS. */
export function installMode(opts: { standalone: boolean; hasPrompt: boolean; ios: boolean }): InstallMode {
  if (opts.standalone) return "hidden";
  if (opts.hasPrompt) return "prompt";
  return opts.ios ? "ios" : "hidden";
}

// --- Zachęta do instalacji po użyciu narzędzia (#749): tylko lokalna preferencja, bez konta i bez licznika pilności.

export const INSTALL_NUDGE_KEY = "wydolni.installNudge";
/** Po którym wejściu w narzędzie (kalkulator, stoper) pokazać zachętę. */
export const INSTALL_NUDGE_AFTER_USES = 2;

export type InstallNudgeState = { uses: number; dismissed: boolean };

/** Czyta zapisany stan; wszystko, co nie jest poprawnym stanem, daje stan początkowy. */
export function parseInstallNudge(raw: string | null): InstallNudgeState {
  if (!raw) return { uses: 0, dismissed: false };
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value === "object" && value !== null) {
      const { uses, dismissed } = value as { uses?: unknown; dismissed?: unknown };
      return {
        uses: typeof uses === "number" && Number.isFinite(uses) && uses > 0 ? Math.min(Math.floor(uses), 1000) : 0,
        dismissed: dismissed === true,
      };
    }
  } catch {
    // zepsuty zapis = zaczynamy od zera
  }
  return { uses: 0, dismissed: false };
}

export function recordInstallNudgeUse(state: InstallNudgeState): InstallNudgeState {
  return { ...state, uses: Math.min(state.uses + 1, 1000) };
}

export function dismissInstallNudge(state: InstallNudgeState): InstallNudgeState {
  return { ...state, dismissed: true };
}

/** Zachęta pojawia się po 2. użyciu narzędzia i nigdy nie wraca po odrzuceniu. */
export function shouldShowInstallNudge(state: InstallNudgeState): boolean {
  return !state.dismissed && state.uses >= INSTALL_NUDGE_AFTER_USES;
}
