import { describe, expect, it } from "vitest";
import { cssVariables } from "./css";
import { createTranslator, t, tp } from "./i18n";
import { colors, DOMAINS, fontSize, isHeadingStyle, lineHeight, space, textStyles, type TextStyleName } from "./index";

describe("colors", () => {
  it("light and dark palettes define the same tokens", () => {
    expect(Object.keys(colors.dark).sort()).toEqual(Object.keys(colors.light).sort());
  });
});

describe("contrast (WCAG AA, 4.5:1 for text)", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = (hex.slice(1).match(/../g) ?? []).map((x) => {
      const v = parseInt(x, 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };
  // Pary z `lane` dla accent/warn pominięte celowo: nigdzie nie występują (accent 4,39:1, warn 4,37:1).
  const textPairs = [
    ["ink", "bg"], ["ink", "surface"], ["muted", "bg"], ["muted", "surface"],
    ["accent", "surface"], ["accent", "accentSoft"], ["onAccent", "accent"],
    ["ink", "lane"], ["muted", "lane"], ["ink", "zebra"], ["muted", "zebra"], ["warn", "surface"], ["warn", "warnSoft"], ["bad", "surface"], ["bad", "badSoft"], ["ok", "okSoft"],
    ["accent", "bg"], ["accent", "zebra"],
    ["muted", "accentSoft"], ["muted", "okSoft"], ["muted", "warnSoft"], ["muted", "badSoft"],
    ["ok", "surface"], ["ok", "bg"], ["warn", "bg"], ["bad", "bg"], ["bad", "lane"],
    // Pary z klas używanych w web (grep text-*/bg-* w apps/web/src): tekst na tle akcentów miękkich, hover:bg-line, bg-ink.
    ["ink", "accentSoft"], ["ink", "okSoft"], ["ink", "warnSoft"], ["ink", "badSoft"],
    ["ink", "line"], ["muted", "line"], ["bg", "ink"], ["onAccent", "bad"],
    // Wyjątek jawny: ok/warn/accent na `lane` (4,39:1 / 4,37:1) — `lane` to tor słupków i tło :hover z ink/muted, tekstu ok/warn na nim nie ma.
    ["ok", "zebra"], ["warn", "zebra"], ["bad", "zebra"],
    ["ink", "moveSoft"], ["ink", "foodSoft"], ["ink", "bodySoft"], ["ink", "restSoft"],
    ["muted", "moveSoft"], ["muted", "foodSoft"], ["muted", "bodySoft"], ["muted", "restSoft"],
  ] as const;
  // Obrys pól formularzy (WCAG 1.4.11): `lineStrong` ≥ 3:1 z kartą i tłem strony, w obu motywach.
  it.each(["light", "dark"] as const)("lineStrong reaches 3:1 on surface and bg (%s)", (theme) => {
    const c = colors[theme];
    expect(ratio(c.lineStrong, c.surface)).toBeGreaterThanOrEqual(3);
    expect(ratio(c.lineStrong, c.bg)).toBeGreaterThanOrEqual(3);
  });
  // Ikony i znaki graficzne (WCAG 1.4.11): 3:1 z kartą; kolory obszarów niosą pierścienie i słupki.
  const graphicPairs = [["move", "surface"], ["food", "surface"], ["body", "surface"], ["rest", "surface"]] as const;

  for (const scheme of ["light", "dark"] as const) {
    for (const [fg, bg] of textPairs) {
      it(`${scheme}: ${fg} on ${bg}`, () => {
        expect(ratio(colors[scheme][fg], colors[scheme][bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
    for (const [fg, bg] of graphicPairs) {
      it(`${scheme}: ${fg} on ${bg} (graphics, 3:1)`, () => {
        expect(ratio(colors[scheme][fg], colors[scheme][bg])).toBeGreaterThanOrEqual(3);
      });
    }
  }
});

describe("domain colours (kokpit)", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = (hex.slice(1).match(/../g) ?? []).map((x) => {
      const v = parseInt(x, 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  for (const scheme of ["light", "dark"] as const) {
    for (const domain of DOMAINS) {
      // Znak graficzny (pierścień, słupek, tło ikony): WCAG 1.4.11 wymaga 3:1 względem tła karty.
      it(`${scheme}: ${domain} mark on surface`, () => {
        expect(ratio(colors[scheme][domain], colors[scheme].surface)).toBeGreaterThanOrEqual(3);
      });
      // Ikona w kolorze `onAccent` na pełnym tle obszaru.
      it(`${scheme}: icon on ${domain}`, () => {
        expect(ratio(colors[scheme].onAccent, colors[scheme][domain])).toBeGreaterThanOrEqual(3);
      });
      it(`${scheme}: ${domain} has a soft track`, () => {
        expect(colors[scheme][`${domain}Soft`]).toMatch(/^#[0-9A-F]{6}$/i);
      });
    }
  }

  it("move is the brand green in both schemes", () => {
    expect(colors.light.move).toBe(colors.light.accent);
    expect(colors.dark.move).toBe(colors.dark.accent);
  });
});

describe("type scale", () => {
  it("every size has a line height at least as tall", () => {
    for (const [name, size] of Object.entries(fontSize)) {
      expect(lineHeight[name as keyof typeof lineHeight]).toBeGreaterThanOrEqual(size);
    }
  });

  it("spacing stays on the 4 px grid", () => {
    for (const value of Object.values(space)) expect(value % 4).toBe(0);
  });
});

describe("cssVariables", () => {
  const css = cssVariables();

  it("emits kebab-case colour variables for both schemes", () => {
    expect(css).toContain("--accent-soft:#EAF6EF;");
    expect(css).toContain("--accent-soft:#13291E;");
    expect(css).toContain("color-scheme:dark;");
  });

  it("emits sizes in px", () => {
    expect(css).toContain("--font-size-md:15px;");
    expect(css).toContain("--rounded-card:14px;");
    expect(css).toContain("--layout-min-width:320px;");
  });

  it("lets an explicit data-theme override the system scheme", () => {
    expect(css).toContain(':root:not([data-theme="light"])');
    expect(css).toContain(':root[data-theme="dark"]');
  });
});

describe("i18n", () => {
  it("returns Polish text for a key", () => {
    expect(t("nav.today")).toBe("Dziś");
  });

  it("interpolates params", () => {
    expect(t("units.km", { value: "21,1" })).toBe("21,1 km");
  });

  it("picks Polish plural forms", () => {
    expect(tp("units.workouts", 1)).toBe("1 trening");
    expect(tp("units.workouts", 3)).toBe("3 treningi");
    expect(tp("units.workouts", 5)).toBe("5 treningów");
    expect(tp("races.ical.done", 1)).toBe("Pobrano plik kalendarza: 1 wydarzenie.");
    expect(tp("races.ical.done", 2)).toBe("Pobrano plik kalendarza: 2 wydarzenia.");
    expect(tp("races.ical.done", 5)).toBe("Pobrano plik kalendarza: 5 wydarzeń.");
    expect(tp("units.workouts", 22)).toBe("22 treningi");
    expect(tp("units.workouts", 1.5)).toBe("1.5 treningu");
  });

  it("falls back to the key when a message is missing", () => {
    const { t: translate } = createTranslator("pl");
    // @ts-expect-error — klucz spoza katalogu
    expect(translate("nav.missing")).toBe("nav.missing");
  });
});

describe("isHeadingStyle", () => {
  it("marks title, heading and display as headings; body, labels and numbers are not", () => {
    const headings = (Object.keys(textStyles) as TextStyleName[]).filter(isHeadingStyle);
    expect(headings).toEqual(["title", "heading", "display"]);
  });
});
