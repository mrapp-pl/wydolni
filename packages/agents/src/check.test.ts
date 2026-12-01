import { describe, expect, it } from "vitest";
import { checkDraft, findQuotes, formatReport, type GateId } from "./check";
import { makeFingerprint } from "./fingerprint";
import { GOOD_DRAFT, SOURCE_TEXT } from "./fixtures";

const gate = (text: string, id: GateId, opts = {}) => checkDraft(text, opts).gates.find((g) => g.id === id)!;
const PORTALS = { portalHosts: ["bieganie.pl"] };

describe("checkDraft — poprawny szkic", () => {
  it("przechodzi bez błędów", () => {
    const report = checkDraft(GOOD_DRAFT, {
      ...PORTALS,
      fingerprints: [makeFingerprint("https://organizator.example.org/wyniki", SOURCE_TEXT, "2026-11-02")],
    });
    expect(report.errors).toBe(0);
    expect(report.ok).toBe(true);
    expect(formatReport(report)).toContain("Wynik: OK");
  });
});

describe("frontmatter", () => {
  it("wymaga pól i poprawnego sluga", () => {
    const g = gate(GOOD_DRAFT.replace("slug: przeglad-tygodnia-test", "slug: Zły Slug").replace(/^author:.*$/m, ""), "frontmatter");
    expect(g.status).toBe("error");
    expect(g.issues.map((i) => i.message).join(" ")).toMatch(/slug/);
    expect(g.issues.map((i) => i.message).join(" ")).toMatch(/author/);
  });
  it("bez bloku frontmatter → błąd", () => {
    expect(gate("## Tytuł\n\nTekst", "frontmatter").status).toBe("error");
  });
  it("źródło bez daty dostępu → błąd", () => {
    expect(gate(GOOD_DRAFT.replace("    accessed: 2026-11-02\n", ""), "frontmatter").status).toBe("error");
  });
});

describe("etykieta AI", () => {
  it("ai_assisted: false → błąd", () => {
    expect(gate(GOOD_DRAFT.replace("ai_assisted: true", "ai_assisted: false"), "ai_label").status).toBe("error");
  });
});

describe("źródła", () => {
  it("link spoza listy sources → błąd", () => {
    const text = GOOD_DRAFT.replace("· [World Athletics", "· [Inny: x](https://inny.example.org/a) · [World Athletics");
    expect(gate(text, "sources").issues.some((i) => i.message.includes("inny.example.org"))).toBe(true);
  });
  it("sekcja newsa bez linii Źródła → błąd", () => {
    const text = GOOD_DRAFT.replace(/\*\*Źródła:\*\*.*\n/, "\n");
    expect(gate(text, "sources").issues.some((i) => i.message.includes("Szybka niedziela"))).toBe(true);
  });
  it("punkt listy bez linku → błąd", () => {
    const text = GOOD_DRAFT.replace("## Warto przeczytać\n", "## Warto przeczytać\n\n- Punkt bez linku, Bieganie.pl\n");
    expect(gate(text, "sources").issues.some((i) => /punkt 1: brak linku/.test(i.message))).toBe(true);
  });
  it("link bez nazwy źródła w tekście → błąd", () => {
    const text = GOOD_DRAFT.replace("[Organizator: wyniki oficjalne]", "[wyniki oficjalne]");
    expect(gate(text, "sources").issues.some((i) => i.message.includes("„Organizator”"))).toBe(true);
  });
  it("jedno źródło w sekcji → ostrzeżenie", () => {
    const text = GOOD_DRAFT.replace(/ · \[World Athletics[^\n]*/, "");
    const g = gate(text, "sources");
    expect(g.issues.some((i) => i.level === "warn" && i.message.includes("tylko jedno źródło"))).toBe(true);
  });
});

describe("cytaty", () => {
  it("cytat do 15 słów przechodzi, dłuższy nie", () => {
    const ok = GOOD_DRAFT.replace("Krótki wstęp redakcji", "Trener powiedział „to był bardzo dobry dzień dla całej grupy” i wstęp redakcji");
    expect(gate(ok, "quotes").status).toBe("ok");
    const long = "„" + Array.from({ length: 16 }, (_, i) => `słowo${i}`).join(" ") + "”";
    expect(gate(GOOD_DRAFT.replace("Krótki wstęp redakcji", long), "quotes").status).toBe("error");
  });
  it("blok cytatu > 15 słów → błąd", () => {
    const block = "> " + Array.from({ length: 20 }, () => "słowo").join(" ");
    expect(gate(GOOD_DRAFT.replace("Krótki wstęp redakcji", `${block}\n\nKrótki wstęp`), "quotes").status).toBe("error");
  });
  it("tytuł źródła w tekście linku nie jest cytatem", () => {
    const longTitle = Array.from({ length: 20 }, (_, i) => `tytuł${i}`).join(" ");
    expect(findQuotes(`[Bieganie.pl: „${longTitle}”](https://bieganie.pl/x)`)).toEqual([]);
  });
});

describe("obrazy", () => {
  it("obraz z obcej domeny → błąd, własny → ok", () => {
    expect(gate(`${GOOD_DRAFT}\n![zdjęcie](https://cdn.example.org/a.jpg)\n`, "images").status).toBe("error");
    expect(gate(`${GOOD_DRAFT}\n![wykres](/blog/wykres.svg)\n`, "images").status).toBe("ok");
    expect(gate(`${GOOD_DRAFT}\n<img src="https://x.example.org/a.png">\n`, "images").status).toBe("error");
  });
});

describe("słowa zakazane", () => {
  it("twierdzenia medyczne → błąd", () => {
    expect(gate(GOOD_DRAFT.replace("Krótki wstęp redakcji", "Ten but leczy zapalenie rozcięgna"), "forbidden").status).toBe("error");
    expect(gate(GOOD_DRAFT.replace("Krótki wstęp redakcji", "Pianka zapobiega kontuzjom"), "forbidden").status).toBe("error");
  });
  it("kontuzja jako fakt jest dozwolona", () => {
    expect(gate(GOOD_DRAFT.replace("Krótki wstęp redakcji", "Zawodnik wrócił po kontuzji"), "forbidden").status).toBe("ok");
  });
});

describe("podobieństwo do źródła", () => {
  it("przepisany akapit → błąd", () => {
    const copied = GOOD_DRAFT.replace(/W niedzielę 1 listopada[^\n]*/, SOURCE_TEXT);
    const g = gate(copied, "similarity", {
      fingerprints: [makeFingerprint("https://organizator.example.org/wyniki", SOURCE_TEXT, "2026-11-02")],
    });
    expect(g.status).toBe("error");
    expect(g.issues.find((i) => i.level === "error")?.message).toMatch(/Szybka niedziela.*organizator\.example\.org/);
  });
  it("własne słowa → bez błędu; brak odcisku → ostrzeżenie", () => {
    const g = gate(GOOD_DRAFT, "similarity", {
      fingerprints: [makeFingerprint("https://organizator.example.org/wyniki", SOURCE_TEXT, "2026-11-02")],
    });
    expect(g.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(g.issues.some((i) => i.message.includes("brak odcisku źródła „World Athletics”"))).toBe(true);
  });
});

describe("własne tytuły", () => {
  it("śródtytuł = tytuł źródła → błąd", () => {
    const text = GOOD_DRAFT.replace("## Szybka niedziela nad jeziorem", "## Jak przygotować się do maratonu");
    expect(gate(text, "headings").status).toBe("error");
  });
  it("tytuł ze skrzynki zwiadowcy też się liczy", () => {
    const g = gate(GOOD_DRAFT, "headings", { sourceTitles: ["Szybka niedziela nad jeziorem w Gdańsku"] });
    expect(g.status).toBe("error");
  });
});

describe("bez lustra", () => {
  it("sekcja tylko z portalem → ostrzeżenie, ponad 3 linki do portalu → ostrzeżenie", () => {
    const onlyPortal = GOOD_DRAFT.replace(
      /\*\*Źródła:\*\*.*\n/,
      "**Źródła:** [Bieganie.pl: tekst](https://bieganie.pl/artykul-testowy/)\n",
    );
    expect(gate(onlyPortal, "mirror", PORTALS).issues.some((i) => i.message.includes("źródło pierwotne"))).toBe(true);
    const many = `${GOOD_DRAFT}${"- Bieganie.pl → [Bieganie.pl: x](https://bieganie.pl/artykul-testowy/)\n".repeat(4)}`;
    expect(gate(many, "mirror", PORTALS).issues.some((i) => i.message.includes("lustra"))).toBe(true);
  });
});
