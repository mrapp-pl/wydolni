import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(__dirname, "../../../../mobile/src", file), "utf8");

describe("mobile auth forms: keyboard Go/Next (#586)", () => {
  it("Field forwards a ref to its TextInput so focus can move to the next field", () => {
    const text = read("components/ui/Field.tsx");
    expect(text).toContain("inputRef");
    expect(text).toContain("ref={inputRef}");
  });

  it.each(["app/logowanie.tsx", "app/rejestracja.tsx", "app/reset-hasla.tsx", "app/nowe-haslo.tsx"])(
    "%s submits from the keyboard and ignores a second press while busy",
    (file) => {
      const text = read(file);
      expect(text).toContain("onSubmitEditing={() => void submit()}");
      expect(text).toMatch(/async function submit\(\) \{\s+if \([^)]*busy[^)]*\) return;/);
    },
  );

  it("login and registration chain email -> password (-> birth year) with the Next key", () => {
    for (const file of ["app/logowanie.tsx", "app/rejestracja.tsx"]) {
      const text = read(file);
      expect(text).toContain("passwordRef.current?.focus()");
      expect(text).toContain("inputRef={passwordRef}");
    }
    expect(read("app/rejestracja.tsx")).toContain("birthYearRef.current?.focus()");
  });

  it("login validates an empty password and guards OAuth against errors and double taps (#931)", () => {
    const text = read("app/logowanie.tsx");
    expect(text).toContain('t("auth.login.errors.password")');
    expect(text).toContain("error={passwordError}");
    expect(text).toMatch(/passwordMissing = !magic && password\.length === 0/);
    const oauth = text.slice(text.indexOf("async function oauth"), text.indexOf("if (account.status === \"disabled\")"));
    expect(oauth).toMatch(/if \(!supabase \|\| busy\) return;/);
    expect(oauth).toContain("catch {");
    expect(oauth).toContain("setBusy(false)");
  });
});
