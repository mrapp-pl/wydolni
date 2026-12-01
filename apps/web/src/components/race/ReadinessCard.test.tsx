import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { longRunReadiness, type LongRunInput } from "@wydolni/core/long-run-readiness";
import { seriousViolations } from "@/test/axe";
import { ReadinessCard } from "./sections";

const TODAY = "2026-12-01";
const run: LongRunInput = { date: "2026-11-20", distanceKm: 28, durationS: 10_200, sport: "run" };
const card = (goalS: number, runs: LongRunInput[] = [run]) => <ReadinessCard readiness={longRunReadiness(runs, goalS, TODAY)!} goalS={goalS} />;
const html = (goalS: number, runs?: LongRunInput[]) => renderToStaticMarkup(card(goalS, runs));

describe("ReadinessCard (#1266)", () => {
  it("pusty stan: brak długich biegów, bez widełek i celu B", () => {
    const h = html(12_600, []);
    expect(h).toContain("Brak długich biegów");
    expect(h).not.toContain("widełki czasu");
    expect(h).not.toContain("karta-startu");
  });

  it("cel w widełkach: pokazuje przedział i status, bez celu B", () => {
    const h = html(20_000);
    expect(h).toContain("Orientacyjne widełki czasu maratonu");
    expect(h).toContain("mieści się w widełkach");
    expect(h).not.toContain("karta-startu");
  });

  it("cel poza zasięgiem: podpowiada cel B i linkuje do Karty startu z tym czasem", () => {
    const h = html(9_000);
    expect(h).toContain("znacznie poniżej");
    expect(h).toMatch(/href="\/narzedzia\/karta-startu\?d=marathon&amp;t=\d+"/);
    expect(h).toContain("cel B");
  });

  it("zawsze ma zastrzeżenie, a tekst nie ocenia zdrowia ani „gotowości”", () => {
    for (const g of [9_000, 12_000, 20_000]) {
      const h = html(g).replace(/<[^>]+>/g, " ");
      expect(h).toContain("nie jest oceną zdrowia");
      expect(h).not.toMatch(/gotow|niegotow|zdrow(?!ia)/i);
    }
  });

  it("karta nie ma naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(card(9_000))).toEqual([]);
  });
});
