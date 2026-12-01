import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Błąd pojawiający się po akcji użytkownika musi być ogłaszany czytnikowi ekranu (InlineError → role="alert").
describe("błędy walidacji w formularzach", () => {
  const files = [
    ["auth/OnboardingForm.tsx", "errors.type"],
    ["nutrition/SettingsCard.tsx", "nutrition.errors.pick"],
  ] as const;
  it.each(files)("%s ogłasza błąd przez InlineError", (file, marker) => {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const line = src.split("\n").find((l, i, all) => l.includes(marker) && (l.includes("InlineError") || all[i + 1]?.includes("InlineError") || all[i - 1]?.includes("InlineError") || all[i - 2]?.includes("InlineError")));
    expect(line).toBeDefined();
    expect(src).not.toMatch(new RegExp(`<p className="[^"]*text-bad">\\{[^}]*${marker.replace(".", "\\.")}`));
  });
});

describe("limit długości wiadomości asystenta", () => {
  it("komunikat o limicie jest połączony z polem przez aria-describedby", () => {
    const src = readFileSync(new URL("../assistant/AiWorkspace.tsx", import.meta.url), "utf8");
    expect(src).toContain('aria-describedby={tooLong ? "assistant-message-limit" : undefined}');
    expect(src).toContain('<p id="assistant-message-limit"');
  });
});
