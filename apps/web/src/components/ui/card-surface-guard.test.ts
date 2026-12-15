import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

/** One shared role per test (UX decision 53+): the card surface lives in `CARD_SURFACE`, not in page-local class strings. */
describe("card surface", () => {
  it("is not hand-rolled outside components/ui (use Card or CARD_SURFACE)", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => /rounded-card border border-line(?: bg-surface)?[ "`]/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});

describe("danger panel", () => {
  it("destructive confirmation boxes use DangerPanel, not a hand-rolled red surface", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => /<(?:div|form)[^>]*className="[^"]*rounded-(?:card|control) border border-bad bg-bad-soft/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});

describe("section headings", () => {
  it("h2 of a card or page block uses SectionTitle, not a hand-written type role", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => /<h2 className="text-(?:lg|md) font-semibold text-ink">/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});

describe("pill labels", () => {
  it("text pills are Badge, not a hand-written <span> with rounded-pill and padding", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => /<(?:span|li)[^>]*className="[^"]*rounded-pill[^"]*\bpx-[0-9.]+/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});

describe("pill links", () => {
  it("soft navigation pills use PILL_LINK, not a copy of its class string", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => readFileSync(f, "utf8").includes("flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium"))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});

describe("form controls", () => {
  it("selects are the shared Select and text inputs use controlClass, not a copy of the control surface", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => /<select[^>]*className="[^"]*rounded-control border/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});

describe("soft pill buttons", () => {
  it("a <button> styled as a soft pill is Button variant=secondary, not a hand-written rounded-pill bg-lane", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => !relative(SRC, f).startsWith(join("components", "ui")))
      .filter((f) => /<button[^>]*className="[^"]*rounded-pill bg-lane/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});
