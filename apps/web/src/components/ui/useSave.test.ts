import { describe, expect, it } from "vitest";
import { attemptSave } from "./useSave";

describe("attemptSave", () => {
  it("zwraca true po udanym zapisie", async () => {
    let called = 0;
    expect(await attemptSave(async () => void called++)).toBe(true);
    expect(called).toBe(1);
  });

  it("zamienia wyjątek na false zamiast go rzucać", async () => {
    expect(
      await attemptSave(async () => {
        throw new Error("boom");
      }),
    ).toBe(false);
  });
});
