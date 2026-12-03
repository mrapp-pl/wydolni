import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("mobile password reveal", () => {
  const field = read("components/ui/Field.tsx");

  it("Field masks by default and toggles via a named, 44 px button", () => {
    expect(field).toMatch(/useState\(false\)/);
    expect(field).toMatch(/secureTextEntry: !shown/);
    expect(field).toMatch(/accessibilityRole="button"/);
    expect(field).toMatch(/auth\.fields\.passwordReveal/);
    expect(field).toMatch(/auth\.fields\.passwordConceal/);
    expect(field).toMatch(/minWidth: layout\.touch, minHeight: layout\.touch/);
  });

  it.each([
    ["app/logowanie.tsx", "current-password"],
    ["app/rejestracja.tsx", "new-password"],
    ["app/nowe-haslo.tsx", "new-password"],
  ])("%s password field uses reveal and keeps autoComplete", (file, ac) => {
    const src = read(file);
    expect(src).toMatch(/^\s*reveal$/m);
    expect(src).not.toMatch(/secureTextEntry/);
    expect(src).toContain(`autoComplete="${ac}"`);
    expect(src).toMatch(/textContentType=/);
  });
});
