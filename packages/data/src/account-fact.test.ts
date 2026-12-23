import { describe, expect, it, vi } from "vitest";
import { accountFact, NO_LASTS_MS } from "./account-fact";
import type { WydolniClient } from "./supabase";

let user: string | null = "a";
const client = { auth: { getSession: async () => ({ data: { session: user ? { user: { id: user } } : null } }) } } as unknown as WydolniClient;

describe("accountFact", () => {
  it("asks once per account and again for another one", async () => {
    const ask = vi.fn(async () => true);
    const fact = accountFact(() => client, ask);
    user = "a";
    expect(await fact()).toBe(true);
    expect(await fact()).toBe(true);
    expect(ask).toHaveBeenCalledTimes(1);
    user = "b";
    await fact();
    expect(ask).toHaveBeenLastCalledWith(client, "b");
  });

  it("a “no” is asked again after a while, a “yes” is not", async () => {
    user = "a";
    let time = 0;
    let answer = false;
    const ask = vi.fn(async () => answer);
    const fact = accountFact(() => client, ask, () => time);
    expect(await fact()).toBe(false);
    answer = true;
    expect(await fact()).toBe(false);
    time = NO_LASTS_MS;
    expect(await fact()).toBe(true);
    time = 100 * NO_LASTS_MS;
    await fact();
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("no without an account, without a client and when the question fails", async () => {
    user = null;
    const ask = vi.fn(async () => true);
    expect(await accountFact(() => client, ask)()).toBe(false);
    expect(await accountFact(() => null, ask)()).toBe(false);
    expect(ask).not.toHaveBeenCalled();
    user = "a";
    expect(await accountFact(() => client, () => Promise.reject(new Error("offline")))()).toBe(false);
  });
});
