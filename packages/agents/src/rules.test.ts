import { describe, expect, it } from "vitest";
import { AI_AGENT_TOKENS, FORBIDDEN_MEDICAL, RULES } from "./rules";

const reasonsFor = (text: string) => FORBIDDEN_MEDICAL.filter((f) => f.pattern.test(text.toLowerCase())).map((f) => f.reason);

describe("FORBIDDEN_MEDICAL", () => {
  const forbidden: [string, string][] = [
    ["Ten but leczy zapalenie rozcięgna", "twierdzenie o leczeniu"],
    ["Plan wyleczy kolano", "twierdzenie o leczeniu"],
    ["Leczenie po urazie trwa miesiące", "twierdzenie o leczeniu"],
    ["Zabieg terapeutyczny dla biegaczy", "terapia"],
    ["Terapia zimnem po biegu", "terapia"],
    ["Samodzielna diagnoza kontuzji", "diagnozowanie"],
    ["Wkładka chroni przed kontuzją", "obietnica zapobiegania urazom"],
    ["Rozciąganie zapobiega urazom", "obietnica zapobiegania urazom"],
    ["Plan gwarantuje zdrowie", "obietnica efektu"],
    ["Cudowny suplement", "twierdzenie paramedyczne"],
    ["Detoks po maratonie", "twierdzenie paramedyczne"],
    ["Bieg spala tłuszcz szybciej", "obietnica odchudzania"],
    ["Lek na ból kolana", "porada lekowa"],
    ["Dawkowanie magnezu", "porada lekowa"],
    ["Aplikacja zastępuje lekarza", "zastępowanie porady lekarza"],
  ];

  it.each(forbidden)("zakazuje: %s", (text, reason) => {
    expect(reasonsFor(text)).toContain(reason);
  });

  const allowed = [
    "Wrócił do biegania po kontuzji kolana",
    "Zawodnik ma za sobą kontuzję i spokojny powrót",
    "Mistrz świata ustanowił rekord trasy",
    "Tempo na półmaraton: kalkulator",
    "Test progowy co sześć tygodni",
    "Zbadaj się u lekarza przed startem",
  ];

  it.each(allowed)("nie flaguje: %s", (text) => {
    expect(reasonsFor(text)).toEqual([]);
  });

  it("dopasowuje całe słowa, nie fragmenty innych słów", () => {
    expect(reasonsFor("Kolega pokleczył się")).toEqual([]);
  });
});

describe("RULES i AI_AGENT_TOKENS", () => {
  it("progi ostrzeżeń są niższe niż progi błędów", () => {
    expect(RULES.similarityWarn).toBeLessThan(RULES.similarityError);
    expect(RULES.copiedRunWarn).toBeLessThan(RULES.copiedRunError);
  });

  it("lista botów AI zawiera główne tokeny i nie ma duplikatów", () => {
    expect(AI_AGENT_TOKENS).toEqual(expect.arrayContaining(["ClaudeBot", "GPTBot", "CCBot"]));
    expect(new Set(AI_AGENT_TOKENS).size).toBe(AI_AGENT_TOKENS.length);
  });
});
