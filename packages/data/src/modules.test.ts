import { describe, expect, it } from "vitest";
import { createModulesRepo, MODULES_KEY } from "./modules";
import { withRemote } from "./remote";
import { memoryStore } from "./store";
import { supabaseRemote } from "./supabase";
import { fakeSupabase, seedProfile } from "./testing/fake-supabase";

const ME = "11111111-1111-4111-8111-111111111111";

function signedIn(device: Record<string, string> = {}) {
  const fake = fakeSupabase({ userId: ME });
  seedProfile(fake, ME);
  return { fake, store: withRemote(memoryStore(device), supabaseRemote(fake.client)) };
}

describe("modules repo", () => {
  it("local mode: null until chosen, then kept on the device in fixed order without duplicates", async () => {
    const store = memoryStore();
    const repo = createModulesRepo(store);
    expect(await repo.get()).toBeNull();
    expect(await repo.save(["strength", "running", "strength"])).toEqual(["running", "strength"]);
    expect(await repo.get()).toEqual(["running", "strength"]);
    expect(JSON.parse((await store.getItem(MODULES_KEY)) ?? "null")).toEqual(["running", "strength"]);
  });

  it("ignores a corrupt device value", async () => {
    expect(await createModulesRepo(memoryStore({ [MODULES_KEY]: "{oops" })).get()).toBeNull();
  });

  it("signed in: saves to profiles.modules and leaves nothing on the device", async () => {
    const { fake, store } = signedIn();
    const repo = createModulesRepo(store);
    await repo.save(["nutrition", "strength"]);
    expect(fake.rows("profiles")[0]!.modules).toEqual(["nutrition", "strength"]);
    expect(await store.getItem(MODULES_KEY)).toBeNull();
    expect(await repo.get()).toEqual(["nutrition", "strength"]);
  });

  it("moves an existing device choice into the profile once", async () => {
    const { fake, store } = signedIn({ [MODULES_KEY]: JSON.stringify(["running", "strength"]) });
    const repo = createModulesRepo(store);
    expect(await repo.adoptDeviceChoice()).toBe(true);
    expect(fake.rows("profiles")[0]!.modules).toEqual(["running", "strength"]);
    expect(await store.getItem(MODULES_KEY)).toBeNull();
    expect(await repo.adoptDeviceChoice()).toBe(false);
  });

  it("a choice already on the account wins over the device one", async () => {
    const { fake, store } = signedIn({ [MODULES_KEY]: JSON.stringify(["running"]) });
    fake.rows("profiles")[0]!.modules = ["nutrition"];
    const repo = createModulesRepo(store);
    await repo.adoptDeviceChoice();
    expect(fake.rows("profiles")[0]!.modules).toEqual(["nutrition"]);
    expect(await repo.get()).toEqual(["nutrition"]);
  });

  it("does nothing without an account", async () => {
    const store = memoryStore({ [MODULES_KEY]: JSON.stringify(["running"]) });
    expect(await createModulesRepo(store).adoptDeviceChoice()).toBe(false);
    expect(await store.getItem(MODULES_KEY)).not.toBeNull();
  });
});
