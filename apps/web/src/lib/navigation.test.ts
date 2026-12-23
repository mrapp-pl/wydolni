import { describe, expect, it } from "vitest";
import type { UserType } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { footerAboutNav, footerMoreNav, isActive, moreGroups, moreTab, navDescription, panelNav, showsBackToMore, siteNav } from "./navigation";

const types: UserType[] = ["runner", "lifestyle", "both"];

describe("panelNav", () => {
  it.each(types)("%s: pulpit jest pierwszy w pasku i w menu", (type) => {
    const nav = panelNav(type);
    expect(nav.tabs[0]?.href).toBe("/app");
    expect(nav.groups[0]?.items[0]?.href).toBe("/app");
  });

  it.each(types)("%s: pasek to Dziś, Kalendarz, Jedzenie, Dziennik (jak w aplikacji, §4)", (type) => {
    expect(panelNav(type).tabs.map((i) => i.href)).toEqual(["/app", "/app/zywienie/kalendarz", "/app/zywienie", "/app/dziennik"]);
  });

  it.each(["runner", "both"] as const)("%s: Plan wypadł z paska, ale jest pierwszy w „Więcej” (decyzja 77)", (type) => {
    const nav = panelNav(type);
    expect(nav.tabs.map((i) => i.href)).not.toContain("/app/plan");
    expect(nav.more[0]?.href).toBe("/app/plan");
  });

  it.each(types)("%s: pasek + „Więcej” nie dublują pozycji", (type) => {
    const nav = panelNav(type);
    const hrefs = [...nav.tabs, ...nav.more].map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it.each(types)("%s: Kalendarz jest w menu i na pasku, a Jedzenie nie świeci na jego stronie", (type) => {
    const nav = panelNav(type);
    const cal = "/app/zywienie/kalendarz";
    expect(nav.groups.flatMap((g) => g.items.map((i) => i.href))).toContain(cal);
    expect(nav.tabs.map((i) => i.href)).toContain(cal);
    expect(isActive(cal, cal)).toBe(true);
    expect(isActive(cal, "/app/zywienie")).toBe(false);
    expect(isActive("/app/zywienie", "/app/zywienie")).toBe(true);
    expect(navDescription[cal]).toBeDefined();
  });

  it.each(types)("%s: Kalendarz stoi w menu zaraz pod pulpitem (decyzja 101)", (type) => {
    expect(panelNav(type).groups[0]?.items.map((i) => i.href)).toEqual(["/app", "/app/zywienie/kalendarz"]);
  });

  it("stopka linkuje strony, które inaczej byłyby sierotami (#1176)", () => {
    const hrefs = footerMoreNav.map((i) => i.href);
    expect(hrefs).toContain("/postanowienie");
    expect(footerAboutNav.map((i) => i.href)).toContain("/odznaka");
  });

  it("lifestyle nie pokazuje planu, startów ani butów", () => {
    const hrefs = panelNav("lifestyle").groups.flatMap((g) => g.items.map((i) => i.href));
    const all = [...hrefs, ...panelNav("lifestyle").more.map((i) => i.href)];
    for (const hidden of ["/app/plan", "/app/starty", "/app/buty"]) expect(all).not.toContain(hidden);
  });

  it("runner i both pokazują grupę treningową z planem", () => {
    for (const type of ["runner", "both"] as const) {
      const training = panelNav(type).groups.find((g) => g.label === "nav.groupTraining");
      expect(training?.items.map((i) => i.href)).toContain("/app/plan");
    }
  });

  it("bez opcji asystenta nie ma asystenta ani trenera", () => {
    for (const type of types) {
      const nav = panelNav(type);
      const hrefs = [...nav.more, ...nav.groups.flatMap((g) => g.items)].map((i) => i.href);
      expect(hrefs).not.toContain("/app/asystent");
      expect(hrefs).not.toContain("/app/trener");
    }
  });

  it("z opcją asystenta dodaje grupę „Trener” zaraz po pulpicie i wpisy w „Więcej”", () => {
    for (const type of types) {
      const base = panelNav(type);
      const nav = panelNav(type, { assistant: true });
      expect(nav.tabs).toEqual(base.tabs);
      expect(nav.more.slice(0, 2).map((i) => i.href)).toEqual(["/app/asystent", "/app/trener"]);
      expect(nav.more.slice(2)).toEqual(base.more);
      expect(nav.groups[0]).toEqual(base.groups[0]);
      expect(nav.groups[1]?.label).toBe("nav.groupCoach");
      expect(nav.groups.slice(2)).toEqual(base.groups.slice(1));
    }
  });
});

describe("strength plan written by a coach", () => {
  it("puts “Siłownia” in the menu even when the module is off or was never chosen", () => {
    const has = (nav: ReturnType<typeof panelNav>) => nav.more.some((i) => i.href === "/app/silownia");
    for (const type of types) {
      expect(has(panelNav(type))).toBe(false);
      expect(has(panelNav(type, { strength: true }))).toBe(true);
      expect(has(panelNav(type, { modules: ["running"] }))).toBe(false);
      expect(has(panelNav(type, { modules: ["running"], strength: true }))).toBe(true);
    }
  });
});

describe("Podopieczni (prowadzenie, nie karty AI)", () => {
  it("modułu trenera albo aktywny link dodaje „Podopieczni” bez asystenta", () => {
    for (const type of types) {
      const base = panelNav(type);
      expect(base.more.map((i) => i.href)).not.toContain("/app/trener/podopieczni");
      for (const nav of [panelNav(type, { athletes: true }), panelNav(type, { modules: ["running", "coach"] })]) {
        expect(nav.more[0]?.href).toBe("/app/trener/podopieczni");
        expect(nav.groups.find((g) => g.label === "nav.groupCoach")?.items.map((i) => i.href)).toEqual(["/app/trener/podopieczni"]);
        // Nie-administrator nigdy nie dostaje ekranu kart AI.
        expect(nav.more.map((i) => i.href)).not.toContain("/app/trener");
      }
    }
  });

  it("u właściciela stoi obok asystenta i kart AI", () => {
    const nav = panelNav("both", { assistant: true, athletes: true });
    expect(nav.groups[1]?.items.map((i) => i.href)).toEqual(["/app/asystent", "/app/trener", "/app/trener/podopieczni"]);
  });

  it("na liście podopiecznych nie zapala się pozycja kart AI", () => {
    expect(isActive("/app/trener/podopieczni/abc", "/app/trener/podopieczni")).toBe(true);
    expect(isActive("/app/trener/podopieczni/abc", "/app/trener")).toBe(false);
    expect(isActive("/app/trener/abc", "/app/trener")).toBe(true);
  });
});

describe("isActive", () => {
  it("pulpit /app jest aktywny tylko na dokładnym adresie", () => {
    expect(isActive("/app", "/app")).toBe(true);
    expect(isActive("/app/plan", "/app")).toBe(false);
  });
  it("pozycja jest aktywna na podstronach, ale nie na podobnym prefiksie", () => {
    expect(isActive("/app/plan", "/app/plan")).toBe(true);
    expect(isActive("/app/plan/2026-11-30", "/app/plan")).toBe(true);
    expect(isActive("/app/planner", "/app/plan")).toBe(false);
  });
});

describe("Połączenia", () => {
  it.each(types)("%s: Połączenia są w grupie „Narzędzia i konto” tuż przed Ustawieniami", (type) => {
    const tools = panelNav(type).groups.find((g) => g.label === "nav.groupTools");
    const hrefs = tools?.items.map((i) => i.href) ?? [];
    expect(hrefs.at(-2)).toBe("/app/polaczenia");
    expect(hrefs.at(-1)).toBe("/app/ustawienia");
  });
});

describe("stałe menu", () => {
  it("menu publiczne i „Więcej” mają adresy", () => {
    expect(siteNav.map((i) => i.href)).toEqual(["/poradniki", "/kalkulatory", "/plany", "/narzedzia", "/starty"]);
    expect(moreTab.href).toBe("/app/wiecej");
  });

  it("each public hub has its own icon, and none reuses the panel Settings icon", () => {
    const icons = siteNav.map((i) => i.icon);
    expect(new Set(icons).size).toBe(icons.length);
    expect(icons).not.toContain("settings");
  });
});

describe("moreGroups", () => {
  it.each(types)("%s: te same pozycje co lista „Więcej”, w grupach menu bocznego, z „Narzędziami i kontem” na końcu", (type) => {
    for (const assistant of [false, true]) {
      const nav = panelNav(type, { assistant });
      const groups = moreGroups(nav);
      const flat = groups.flatMap((g) => g.items.map((i) => i.href)).sort();
      expect(flat).toEqual(nav.more.map((i) => i.href).sort());
      expect(groups.every((g) => g.items.length > 0)).toBe(true);
      expect(groups.at(-1)?.label).toBe("nav.groupTools");
    }
  });

  it("każda pozycja „Więcej” ma opis, a opisy są w i18n", () => {
    for (const type of types) {
      for (const item of moreGroups(panelNav(type, { assistant: true, athletes: true })).flatMap((g) => g.items)) {
        const key = navDescription[item.href];
        expect(key, item.href).toBeDefined();
        expect(t(key as MessageKey).length).toBeGreaterThan(5);
      }
    }
  });
});

describe("public menu (ux-kierunek §6)", () => {
  it("has at most 6 items and every page that left the top level is still linked from the footer", () => {
    expect(siteNav.length).toBeLessThanOrEqual(6);
    const footer = footerMoreNav.map((i) => i.href);
    for (const href of ["/tempo", "/katalog", "/blog", "/slownik"]) expect(footer).toContain(href);
  });
  it("footer 'About' column keeps the changelog, roadmap, clubs, badge, RSS and help links", () => {
    expect(footerAboutNav.map((i) => i.href)).toEqual(["/zmiany", "/roadmapa", "/dla-klubow", "/odznaka", "/blog/rss.xml", "/pomoz"]);
    for (const item of footerAboutNav) expect(t(item.label).length).toBeGreaterThan(2);
  });
});

describe("footer links", () => {
  it("lists every address once (no duplicates between the menu and the extra row)", () => {
    const hrefs = [...siteNav, ...footerMoreNav].map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("showsBackToMore (#1057)", () => {
  const screens = ["/app/cele", "/app/starty", "/app/kalkulatory", "/app/buty", "/app/trendy", "/app/profil", "/app/ustawienia"];

  it("tryb biegacza: ekrany z „Więcej” mają link powrotny", () => {
    const { more } = panelNav("runner");
    for (const path of screens) expect(showsBackToMore(path, more), path).toBe(true);
  });

  it("Jedzenie jest dolną zakładką w każdym trybie, więc nie ma linku powrotnego", () => {
    for (const type of types) expect(showsBackToMore("/app/zywienie", panelNav(type).more), type).toBe(false);
  });

  it("pulpit i zakładki dolnego paska (w tym Kalendarz) nie mają linku; Plan biegacza już ma", () => {
    expect(showsBackToMore("/app", panelNav("runner").more)).toBe(false);
    expect(showsBackToMore("/app/zywienie/kalendarz", panelNav("runner").more)).toBe(false);
    expect(showsBackToMore("/app/plan", panelNav("runner").more)).toBe(true);
    expect(showsBackToMore("/app/dziennik", panelNav("runner").more)).toBe(false);
  });
});

describe("panelNav with chosen modules", () => {
  const hrefs = (n: ReturnType<typeof panelNav>) => n.groups.flatMap((g) => g.items.map((i) => i.href));
  it("changes nothing without a choice", () => {
    expect(panelNav("runner", { modules: null })).toEqual(panelNav("runner"));
  });
  it("hides running pages when running is off, keeps nutrition", () => {
    const nav = panelNav("both", { modules: ["nutrition"] });
    expect(hrefs(nav)).not.toContain("/app/plan");
    expect(hrefs(nav)).not.toContain("/app/starty");
    expect(hrefs(nav)).not.toContain("/app/buty");
    expect(hrefs(nav)).toContain("/app/zywienie");
  });
  it("hides nutrition from tabs and groups when it is off, and drops empty groups", () => {
    const nav = panelNav("both", { modules: ["running"] });
    expect(nav.tabs.map((i) => i.href)).not.toContain("/app/zywienie");
    expect(hrefs(nav)).not.toContain("/app/zywienie");
    const none = panelNav("both", { modules: [] });
    expect(none.groups.every((g) => g.items.length > 0)).toBe(true);
    expect(hrefs(none)).toContain("/app/ustawienia");
  });
  it("lets modules override the account type", () => {
    expect(hrefs(panelNav("lifestyle", { modules: ["running", "nutrition"] }))).toContain("/app/plan");
  });
});

describe("strength module in the menu", () => {
  const all = (n: ReturnType<typeof panelNav>) => [...n.tabs, ...n.more, ...n.groups.flatMap((g) => g.items)].map((i) => i.href);
  it("stays hidden without an explicit module choice", () => {
    for (const type of ["runner", "lifestyle", "both"] as const) expect(all(panelNav(type))).not.toContain("/app/silownia");
  });
  it("shows in the menu and in Więcej once strength is on", () => {
    const nav = panelNav("both", { modules: ["running", "strength"] });
    expect(nav.more.map((i) => i.href)).toContain("/app/silownia");
    expect(nav.groups.flatMap((g) => g.items.map((i) => i.href))).toContain("/app/silownia");
  });
  it("hides when strength is off", () => {
    expect(all(panelNav("both", { modules: ["running", "nutrition"] }))).not.toContain("/app/silownia");
  });
});
