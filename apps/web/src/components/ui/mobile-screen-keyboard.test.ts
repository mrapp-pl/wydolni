import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("mobile Screen", () => {
  it("defaults to keyboardShouldPersistTaps=handled so the first tap on a button works with the keyboard open", () => {
    const text = readFileSync(join(__dirname, "../../../../mobile/src/components/ui/Screen.tsx"), "utf8");
    expect(text).toContain('keyboardShouldPersistTaps="handled"');
    // the default must come before {...props}, so a screen can still override it
    expect(text.indexOf("keyboardShouldPersistTaps")).toBeLessThan(text.indexOf("{...props}"));
  });
});
