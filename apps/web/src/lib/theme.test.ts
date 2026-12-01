import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_KEY, applyTheme, readTheme, themeInitScript } from "./theme";

function fakeStorage(initial: Record<string, string> = {}, throws = false) {
  const data = new Map(Object.entries(initial));
  const guard = () => {
    if (throws) throw new Error("blocked");
  };
  return {
    data,
    getItem: (k: string) => (guard(), data.get(k) ?? null),
    setItem: (k: string, v: string) => (guard(), void data.set(k, v)),
    removeItem: (k: string) => (guard(), void data.delete(k)),
  };
}

function fakeRoot() {
  const attrs = new Map<string, string>();
  return {
    attrs,
    setAttribute: (k: string, v: string) => void attrs.set(k, v),
    removeAttribute: (k: string) => void attrs.delete(k),
  };
}

let storage: ReturnType<typeof fakeStorage>;
let root: ReturnType<typeof fakeRoot>;

function install(s: ReturnType<typeof fakeStorage>) {
  storage = s;
  root = fakeRoot();
  vi.stubGlobal("window", { localStorage: s });
  vi.stubGlobal("document", { documentElement: root });
}

beforeEach(() => install(fakeStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("readTheme", () => {
  it("domyślnie „system”", () => expect(readTheme()).toBe("system"));
  it("zwraca zapisany jasny / ciemny", () => {
    for (const value of ["light", "dark"] as const) {
      install(fakeStorage({ [THEME_KEY]: value }));
      expect(readTheme()).toBe(value);
    }
  });
  it("nieznana wartość = „system”", () => {
    install(fakeStorage({ [THEME_KEY]: "neon" }));
    expect(readTheme()).toBe("system");
  });
  it("zablokowany storage nie wyrzuca błędu", () => {
    install(fakeStorage({}, true));
    expect(readTheme()).toBe("system");
  });
});

describe("applyTheme", () => {
  it("ciemny: atrybut i zapis", () => {
    applyTheme("dark");
    expect(root.attrs.get("data-theme")).toBe("dark");
    expect(storage.data.get(THEME_KEY)).toBe("dark");
  });
  it("system: usuwa atrybut i klucz", () => {
    applyTheme("light");
    applyTheme("system");
    expect(root.attrs.has("data-theme")).toBe(false);
    expect(storage.data.has(THEME_KEY)).toBe(false);
  });
  it("zablokowany storage: atrybut i tak ustawiony", () => {
    install(fakeStorage({}, true));
    expect(() => applyTheme("dark")).not.toThrow();
    expect(root.attrs.get("data-theme")).toBe("dark");
  });
});

describe("themeInitScript", () => {
  const run = (stored: string | null) => {
    const r = fakeRoot();
    const ls = { getItem: () => stored };
    new Function("localStorage", "document", themeInitScript)(ls, { documentElement: r });
    return r.attrs.get("data-theme");
  };
  it("ustawia tylko jasny lub ciemny", () => {
    expect(run("dark")).toBe("dark");
    expect(run("light")).toBe("light");
    expect(run("x")).toBeUndefined();
    expect(run(null)).toBeUndefined();
  });
  it("używa tego samego klucza co moduł", () => expect(themeInitScript).toContain(JSON.stringify(THEME_KEY)));
});
