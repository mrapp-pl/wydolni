// The one card that tells a runner about the gym (#2439). The gym stays off until the runner switches it on
// (decision 004); this only decides who is told it exists, and that switching it on takes nothing else away.

import { isModuleVisible, toggleModule, type AppModule } from "./app-modules";

/** Device setting written by "Nie teraz"; the `wydolni:` prefix makes "Usuń wszystkie dane" clear it too. */
export const GYM_INVITE_DISMISS_KEY = "wydolni:gymInviteDismissed";

export interface GymInviteInput {
  /** the module choice, the account type and the coach link have all been read */
  ready: boolean;
  /** modules in force (the choice, or the default of the account type) */
  modules: readonly AppModule[];
  strengthOn: boolean;
  /** someone coaches this account: what they train is between them */
  coached: boolean;
  /** "Nie teraz" was tapped on this device */
  dismissed: boolean;
}

/** Only for a runner without the gym and without a coach, until they say no. */
export function showGymInvite({ ready, modules, strengthOn, coached, dismissed }: GymInviteInput): boolean {
  return ready && !dismissed && !strengthOn && !coached && isModuleVisible(modules, "running");
}

/** The choice to save for "Wybierz plan": everything in force today, plus the gym. */
export function modulesWithGym(modules: readonly AppModule[]): AppModule[] {
  return toggleModule(modules, "strength", true);
}
