import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seriousViolations } from "@/test/axe";
import { GoalPlanTool } from "./GoalPlanTool";

describe("GoalPlanTool", () => {
  it("nie podpowiada 20 km — pole kilometrów startuje puste, z podpowiedzią o 0 dla początkujących", () => {
    const html = renderToStaticMarkup(<GoalPlanTool />);
    expect(html).not.toContain('value="20"');
    expect(html).toContain("Wpisz 0, jeśli dopiero zaczynasz");
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("ma opcjonalne pole godziny treningów, domyślnie puste (wpisy całodniowe)", () => {
    const html = renderToStaticMarkup(<GoalPlanTool />);
    expect(html).toContain("Godzina treningów (opcjonalnie)");
    expect(html).toMatch(/<input[^>]*id="goal-time"[^>]*type="time"[^>]*value=""/);
  });

  afterEach(() => vi.useRealTimers());

  it("pokazuje odliczanie do domyślnej daty startu, bez oceny przygotowania", () => {
    // poniedziałek 2026-11-30 → domyślny start = następny poniedziałek + 12 tyg. + 6 dni = 90 dni
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00+01:00"));
    const html = renderToStaticMarkup(<GoalPlanTool />);
    expect(html).toMatch(/Do startu: 12 tygodni i 6 dni/);
    expect(html).toContain("To tylko liczenie dni.");
    expect(html).not.toMatch(/zdążysz/i);
  });

  it("formularz nie ma naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(<GoalPlanTool />)).toEqual([]);
  });
});
