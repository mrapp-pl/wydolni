import { describe, expect, it } from "vitest";
import { defaultModules } from "./app-modules";
import { modulesWithGym, showGymInvite, type GymInviteInput } from "./gym-invite";

const runner: GymInviteInput = { ready: true, modules: defaultModules("both"), strengthOn: false, coached: false, dismissed: false };

describe("gym invite", () => {
  it("shows to a runner who never chose modules", () => {
    expect(showGymInvite(runner)).toBe(true);
  });

  it("stays away until everything is read, after 'no', with the gym on, with a coach and without running", () => {
    expect(showGymInvite({ ...runner, ready: false })).toBe(false);
    expect(showGymInvite({ ...runner, dismissed: true })).toBe(false);
    expect(showGymInvite({ ...runner, strengthOn: true })).toBe(false);
    expect(showGymInvite({ ...runner, coached: true })).toBe(false);
    expect(showGymInvite({ ...runner, modules: defaultModules("lifestyle") })).toBe(false);
  });

  it("switches the gym on without dropping any other module", () => {
    expect(modulesWithGym(defaultModules("both"))).toEqual(["running", "nutrition", "strength"]);
    expect(modulesWithGym(["running", "coach"])).toEqual(["running", "strength", "coach"]);
  });
});
