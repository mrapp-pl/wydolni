import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path: string) => readFileSync(resolve(src, path), "utf8");
const staticImport = /^import\s(?!type\s)[^;]*?from\s+"([^"]+)"/gm;
const staticSpecs = (path: string) => [...read(path).matchAll(staticImport)].map((m) => m[1]!);

describe("klient Supabase doładowywany (strony logowania)", () => {
  it("client-lazy nie importuje SDK ani client.ts statycznie", () => {
    const specs = staticSpecs("lib/supabase/client-lazy.ts");
    expect(specs.filter((s) => s.startsWith("@supabase/") || s === "./client")).toEqual([]);
    expect(read("lib/supabase/client-lazy.ts")).toContain('import("@supabase/ssr")');
  });

  it.each(["components/auth/LoginForm.tsx", "components/auth/PasswordForms.tsx", "lib/account.ts"])(
    "%s nie ciągnie SDK do paczki początkowej",
    (file) => {
      const specs = staticSpecs(file);
      expect(specs).not.toContain("@/lib/supabase/client");
      expect(specs).not.toContain("./supabase/client");
      expect(specs.filter((s) => s.startsWith("@supabase/") && s !== "@supabase/supabase-js")).toEqual([]);
    },
  );
});
