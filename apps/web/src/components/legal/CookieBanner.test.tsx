// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let pathname = "/kalkulatory";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { ANALYTICS_CONSENT_KEY, closeCookieSettings, readAnalyticsConsent } from "@/lib/analytics-consent";
import { CookieBanner } from "./CookieBanner";
import { CookieSettingsButton } from "./CookieSettingsButton";

const texts = {
  title: "Statystyki",
  body: "Treść",
  policy: "Polityka",
  reject: "Tylko niezbędne",
  accept: "Akceptuję statystyki",
  close: "Zamknij",
  statusOn: "Teraz: włączone",
  statusOff: "Teraz: tylko niezbędne",
};

let host: HTMLDivElement;
let root: Root;

async function render(enabled = true) {
  await act(async () =>
    root.render(
      <>
        <main id="tresc" tabIndex={-1} />
        <footer>
          <CookieSettingsButton label="Ustawienia cookies" />
        </footer>
        <CookieBanner enabled={enabled} texts={texts} />
      </>,
    ),
  );
}
const banner = () => host.querySelector("section");
const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label);
async function click(label: string) {
  const target = button(label);
  if (!target) throw new Error(`brak przycisku ${label}`);
  await act(async () => {
    target.focus();
    target.click();
  });
}
const stored = () => JSON.parse(window.localStorage.getItem(ANALYTICS_CONSENT_KEY) ?? "null") as { granted: boolean } | null;

beforeEach(() => {
  pathname = "/kalkulatory";
  window.localStorage.clear();
  readAnalyticsConsent();
  closeCookieSettings();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("CookieBanner", () => {
  it("na serwerze nic nie renderuje (strony zostają statyczne)", () => {
    expect(renderToStaticMarkup(<CookieBanner enabled texts={texts} />)).toBe("");
  });

  it("bez skonfigurowanego GA się nie pokazuje", async () => {
    await render(false);
    expect(banner()).toBeNull();
  });

  it("pokazuje się na stronie publicznej, dopóki odwiedzający nie wybierze — z linkiem do Polityki", async () => {
    await render();
    expect(banner()?.getAttribute("aria-labelledby")).toBe(host.querySelector("h2")?.id);
    expect(banner()?.textContent).toContain("Treść");
    expect(host.querySelector("a")?.getAttribute("href")).toMatch(/^\/prywatnosc#/);
    // dwa równorzędne przyciski: te same klasy, cel dotyku 44 px
    expect(button(texts.accept)?.className).toBe(button(texts.reject)?.className);
    expect(button(texts.accept)?.className).toContain("min-h-11");
    // bez opcji „Zamknij” przy pierwszym pokazaniu (trzeba wybrać, wybór jest symetryczny)
    expect(button(texts.close)).toBeUndefined();
  });

  it("nie pokazuje się w panelu, na logowaniu ani w widżetach", async () => {
    for (const path of ["/app/dziennik", "/logowanie", "/rejestracja", "/embed/kalkulator-tempa", "/admin"]) {
      pathname = path;
      await render();
      expect(banner(), path).toBeNull();
    }
  });

  it("„Akceptuję statystyki” zapisuje zgodę i chowa baner", async () => {
    await render();
    await click(texts.accept);
    expect(stored()?.granted).toBe(true);
    expect(banner()).toBeNull();
    expect(document.activeElement?.id).toBe("tresc");
  });

  it("„Tylko niezbędne” zapisuje odmowę i chowa baner", async () => {
    await render();
    await click(texts.reject);
    expect(stored()?.granted).toBe(false);
    expect(banner()).toBeNull();
  });

  it("„Ustawienia cookies” otwierają baner ponownie: fokus na nagłówku, stan wyboru, Escape zamyka bez zmian", async () => {
    await render();
    await click(texts.accept);
    await click("Ustawienia cookies");
    expect(banner()).not.toBeNull();
    expect(button("Ustawienia cookies")?.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(host.querySelector("h2"));
    expect(banner()?.textContent).toContain(texts.statusOn);
    await act(async () => {
      banner()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(banner()).toBeNull();
    expect(stored()?.granted).toBe(true);
    expect(document.activeElement).toBe(button("Ustawienia cookies"));
  });

  it("wycofanie zgody z „Ustawień cookies” zapisuje odmowę i wraca fokusem do stopki", async () => {
    await render();
    await click(texts.accept);
    await click("Ustawienia cookies");
    await click(texts.reject);
    expect(stored()?.granted).toBe(false);
    expect(banner()).toBeNull();
    expect(document.activeElement).toBe(button("Ustawienia cookies"));
    // ponowne otwarcie pokazuje aktualny stan
    await click("Ustawienia cookies");
    expect(banner()?.textContent).toContain(texts.statusOff);
    await click(texts.close);
    expect(banner()).toBeNull();
  });
});
