import { describe, expect, it } from "vitest";
import { attempt } from "./attempt";

describe("attempt", () => {
  it("returns the value of a resolved write", async () => {
    expect(await attempt(async () => 7)).toEqual({ ok: true, value: 7 });
  });
  it("turns a rejected write into ok:false instead of throwing", async () => {
    expect(await attempt(() => Promise.reject(new Error("offline")))).toEqual({ ok: false });
  });
  it("turns a synchronous throw into ok:false", async () => {
    expect(
      await attempt(() => {
        throw new Error("boom");
      }),
    ).toEqual({ ok: false });
  });
});
