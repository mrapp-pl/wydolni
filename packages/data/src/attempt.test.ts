import { describe, expect, it } from "vitest";
import { attempt } from "./attempt";

describe("attempt", () => {
  it("returns the value of a resolved promise", async () => {
    expect(await attempt(async () => 42)).toEqual({ ok: true, value: 42 });
  });
  it("accepts a synchronous return", async () => {
    expect(await attempt(() => "x")).toEqual({ ok: true, value: "x" });
  });
  it("turns a rejection into ok:false without throwing", async () => {
    expect(await attempt(() => Promise.reject(new Error("boom")))).toEqual({ ok: false });
  });
  it("turns a synchronous throw into ok:false", async () => {
    expect(
      await attempt(() => {
        throw new Error("sync");
      }),
    ).toEqual({ ok: false });
  });
});
