import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { appReportUrl, maskScreenPath, calcReportUrl, fixTextUrl, pageReportUrl, feedbackLinks, ideaUrlForPhrase, IDEA_PHRASE_MAX, RACE_SUGGEST_URL, raceCorrectionUrl, CALC_SUGGEST_URL, GLOSSARY_SUGGEST_URL, REPORT_BODY_MAX } from "./feedback-links";


// Issue form file names stay Polish (links from the live site); label names are English.
const TEMPLATE_LABEL: Record<string, string> = { pomysl: "idea", blad: "bug" };

describe("feedbackLinks", () => {
  it("prowadzą tylko do szablonów zgłoszeń, bez parametrów użytkownika", () => {
    for (const link of feedbackLinks) {
      const url = new URL(link.href);
      expect(url.origin).toBe("https://github.com");
      expect([...url.searchParams.keys()]).toEqual(["template"]);
    }
  });

  it("każdy link ma istniejący szablon z etykietą i ostrzeżeniem o danych wrażliwych", () => {
    for (const link of feedbackLinks) {
      const file = new URL(link.href).searchParams.get("template") ?? "";
      const yml = readFileSync(resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE", file), "utf8");
      expect(yml).toContain(`labels: ["${TEMPLATE_LABEL[link.template]}"]`);
      expect(yml).toContain("Nie wpisuj danych osobowych ani zdrowotnych");
    }
  });

  describe("calcReportUrl", () => {
    it("podstawia tylko szablon, tytuł i adres strony", () => {
      const url = new URL(calcReportUrl("/kalkulatory/tempo", "Kalkulator tempa"));
      expect([...url.searchParams.keys()].sort()).toEqual(["kroki", "template", "title"]);
      expect(url.searchParams.get("kroki")).toContain("https://www.wydolni.pl/kalkulatory/tempo");
    });

    it("odrzuca zapytanie i fragment (wartości pól nie trafiają do zgłoszenia)", () => {
      const url = new URL(calcReportUrl("/kalkulatory/strefy-tetna?hr=190&w=80#x", "Strefy"));
      expect(url.searchParams.get("kroki")).not.toMatch(/hr=|w=80|#x/);
    });

    it("trzyma limit długości i kodowanie", () => {
      const url = calcReportUrl("/kalkulatory/a", "ż".repeat(500));
      expect(new URL(url).searchParams.get("title")?.length).toBeLessThanOrEqual(120);
      expect(new URL(url).searchParams.get("kroki")?.length).toBeLessThanOrEqual(REPORT_BODY_MAX);
    });
  });

  describe("ideaUrlForPhrase", () => {
    const text = { title: "Pomysł: kalkulator — {phrase}", problem: "Szukam: „{phrase}”" };

    it("wstawia frazę dosłownie, bez rozwijania wzorców $& $' $` i $$", () => {
      for (const phrase of ["a$&b", "a$'b", "a$`b", "a$$b"]) {
        const url = new URL(ideaUrlForPhrase(phrase, text));
        expect(url.searchParams.get("title"), phrase).toBe(`Pomysł: kalkulator — ${phrase}`);
        expect(url.searchParams.get("problem"), phrase).toBe(`Szukam: „${phrase}”`);
      }
    });

    it("koduje frazę i wstawia ją do tytułu i opisu szablonu „Pomysł”", () => {
      const url = new URL(ideaUrlForPhrase("żele & woda=100%", text));
      expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/issues/new");
      expect(url.searchParams.get("template")).toBe("pomysl.yml");
      expect(url.searchParams.get("title")).toBe("Pomysł: kalkulator — żele & woda=100%");
      expect(url.searchParams.get("problem")).toBe("Szukam: „żele & woda=100%”");
    });

    it("przycina frazę do 80 znaków (także znaków spoza BMP) i zwija odstępy", () => {
      const long = "a".repeat(200);
      expect(new URL(ideaUrlForPhrase(long, text)).searchParams.get("title")).toBe(`Pomysł: kalkulator — ${"a".repeat(IDEA_PHRASE_MAX)}`);
      const emoji = "🏃".repeat(100);
      expect([...(new URL(ideaUrlForPhrase(emoji, text)).searchParams.get("title") ?? "")].filter((c) => c === "🏃")).toHaveLength(IDEA_PHRASE_MAX);
      expect(new URL(ideaUrlForPhrase("  a \n  b ", text)).searchParams.get("title")).toBe("Pomysł: kalkulator — a b");
    });

    it("pusta fraza → sam szablon, bez parametrów frazy", () => {
      expect(ideaUrlForPhrase("   ", text)).toBe("https://github.com/mrapp-pl/wydolni/issues/new?template=pomysl.yml");
    });
  });
});

describe("RACE_SUGGEST_URL", () => {
  it("wskazuje istniejący szablon start.yml z etykietą i polem źródła", () => {
    const url = new URL(RACE_SUGGEST_URL);
    expect(url.searchParams.get("template")).toBe("start.yml");
    const template = readFileSync(resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE/start.yml"), "utf8");
    expect(template).toContain("id: zrodlo");
    expect(template).toContain('labels: ["community"]');
  });
});

describe("fixTextUrl", () => {
  it("podstawia szablon, tytuł i adres strony — nic więcej", () => {
    const url = new URL(fixTextUrl("/poradniki/interwaly", "Interwały"));
    expect([...url.searchParams.keys()].sort()).toEqual(["strona", "template", "title"]);
    expect(url.searchParams.get("template")).toBe("popraw-tresc.yml");
    expect(url.searchParams.get("strona")).toBe("https://www.wydolni.pl/poradniki/interwaly");
  });

  it("odrzuca zapytanie, fragment i adresy względem protokołu", () => {
    for (const bad of ["/a?hr=190", "/a#x", "//evil.example/a", "http://x", "a b"]) {
      expect(new URL(fixTextUrl(bad, "T")).searchParams.get("strona")).toBe("https://www.wydolni.pl/");
    }
  });

  it("przycina tytuł do 120 znaków i usuwa nowe linie", () => {
    const title = new URL(fixTextUrl("/a", `x\ny${"ż".repeat(500)}`)).searchParams.get("title") ?? "";
    expect(title.length).toBeLessThanOrEqual(120);
    expect(title).not.toContain("\n");
  });

  it("szablon popraw-tresc.yml istnieje i ma ostrzeżenie o danych osobowych", () => {
    const yml = readFileSync(resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE/popraw-tresc.yml"), "utf8");
    expect(yml).toContain("id: strona");
    expect(yml).toContain("Nie wpisuj danych osobowych ani zdrowotnych");
  });
});

describe("appReportUrl", () => {
  it("maskuje identyfikatory w ścieżce", () => {
    expect(maskScreenPath("/app/dziennik/3f2b8c1e-1a2b-4c3d-8e9f-0123456789ab")).toBe("/app/dziennik/…");
    expect(maskScreenPath("/app/plan/12345")).toBe("/app/plan/…");
    expect(maskScreenPath("/app/dziennik")).toBe("/app/dziennik");
  });

  it("odrzuca zapytanie, fragment i adresy względem protokołu", () => {
    expect(maskScreenPath("/app/rok?email=a@b.pl#x")).toBe("/app/rok");
    expect(maskScreenPath("//evil.example")).toBe("/");
    expect(maskScreenPath("http://x")).toBe("/");
  });

  it("niesie tylko szablon, tytuł i ekran — bez zapytania i identyfikatorów", () => {
    const url = new URL(appReportUrl("/app/dziennik/3f2b8c1e-1a2b-4c3d-8e9f-0123456789ab?hr=190"));
    expect([...url.searchParams.keys()].sort()).toEqual(["kroki", "template", "title"]);
    expect(url.searchParams.get("template")).toBe("blad.yml");
    expect(url.toString()).not.toMatch(/3f2b8c1e|hr=190/);
    expect(url.searchParams.get("kroki")).toBe("Ekran: /app/dziennik/…\n");
  });
});

describe("CALC_SUGGEST_URL", () => {
  it("prowadzi do istniejącego szablonu z dwoma polami i ostrzeżeniem o danych", () => {
    const url = new URL(CALC_SUGGEST_URL);
    expect(url.origin).toBe("https://github.com");
    expect([...url.searchParams.keys()]).toEqual(["template"]);
    const yml = readFileSync(resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE", url.searchParams.get("template") ?? ""), "utf8");
    expect(yml).toContain('labels: ["idea"]');
    expect(yml).toContain("Nie wpisuj danych osobowych ani zdrowotnych");
    expect(yml.match(/type: textarea/g)).toHaveLength(2);
  });
});

describe("raceCorrectionUrl", () => {
  const title = "Poprawka startu: {name}";
  it("podstawia nazwę ze znakami polskimi i adres strony startu", () => {
    const url = new URL(raceCorrectionUrl({ id: "polmaraton-lodz-2027", name: "Półmaraton Łódź" }, title));
    expect(url.searchParams.get("template")).toBe("popraw-start.yml");
    expect(url.searchParams.get("title")).toBe("Poprawka startu: Półmaraton Łódź");
    expect(url.searchParams.get("start")).toBe("https://www.wydolni.pl/starty/polmaraton-lodz-2027");
    expect([...url.searchParams.keys()].sort()).toEqual(["start", "template", "title"]);
  });
  it("wstawia nazwę dosłownie, także ze wzorcami $& i $$", () => {
    const url = new URL(raceCorrectionUrl({ id: "x-2027", name: "Bieg $& za $$" }, title));
    expect(url.searchParams.get("title")).toBe("Poprawka startu: Bieg $& za $$");
  });
  it("przycina tytuł do 120 znaków i pomija niepoprawny identyfikator", () => {
    const url = new URL(raceCorrectionUrl({ id: "../x?y", name: "A".repeat(300) }, title));
    expect(url.searchParams.get("title")?.length).toBe(120);
    expect(url.searchParams.has("start")).toBe(false);
  });
  it("szablon istnieje, wymaga źródła i ostrzega o danych osobowych", () => {
    const yml = readFileSync(resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE/popraw-start.yml"), "utf8");
    expect(yml).toMatch(/id: zrodlo[\s\S]*?required: true/);
    expect(yml).toContain("Nie wpisuj danych osobowych");
  });
});

describe("GLOSSARY_SUGGEST_URL", () => {
  it("uses the idea template with the title prefix and nothing else", () => {
    const url = new URL(GLOSSARY_SUGGEST_URL);
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/issues/new");
    expect([...url.searchParams.keys()].sort()).toEqual(["template", "title"]);
    expect(url.searchParams.get("template")).toBe("pomysl.yml");
    expect(url.searchParams.get("title")).toBe("Hasło: ");
    const yml = readFileSync(resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE/pomysl.yml"), "utf8");
    expect(yml).toContain('labels: ["idea"]');
  });
});

describe("pageReportUrl", () => {
  it("fills only template, title and page address", () => {
    const url = new URL(pageReportUrl("/narzedzia/stoper-interwalow", "/narzedzia/stoper-interwalow"));
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/issues/new");
    expect([...url.searchParams.keys()].sort()).toEqual(["kroki", "template", "title"]);
    expect(url.searchParams.get("template")).toBe("blad.yml");
    expect(url.searchParams.get("kroki")).toBe("Strona: https://www.wydolni.pl/narzedzia/stoper-interwalow\n");
  });

  it("drops query, fragment, whitespace and protocol-relative paths", () => {
    for (const bad of ["/kalkulatory/a?hr=190#x", "//evil.example/x", "/a b", "no-slash"]) {
      const kroki = new URL(pageReportUrl(bad, "T")).searchParams.get("kroki");
      expect(kroki).toBe("Strona: https://www.wydolni.pl/\n");
    }
  });

  it("encodes special characters and round-trips them", () => {
    const title = 'Tempo & "czas" <b>ż/ó</b> #1?x=y';
    const href = pageReportUrl("/tempo/x", title);
    expect(href).not.toMatch(/[<>"]/);
    expect(new URL(href).searchParams.get("title")).toBe(`Błąd na stronie: ${title}`);
  });

  it("truncates long titles to 120 characters without splitting surrogate pairs", () => {
    for (const long of ["ż".repeat(500), "🏃".repeat(500)]) {
      const title = new URL(pageReportUrl("/a", long)).searchParams.get("title")!;
      expect([...title].length).toBe(120);
      expect(title).not.toContain("\uFFFD");
    }
  });

  it("collapses whitespace in the title", () => {
    expect(new URL(pageReportUrl("/a", "  A \n  B ")).searchParams.get("title")).toBe("Błąd na stronie: A B");
  });
});
