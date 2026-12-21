// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let pathname = "/kalkulatory";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
// Skrypt Google nie jest pobierany w teście — sprawdzamy tylko, czy komponent go wstawia.
vi.mock("next/script", () => ({ default: ({ src }: { src: string }) => <i data-script={src} /> }));

import { readAnalyticsConsent, writeAnalyticsConsent } from "@/lib/analytics-consent";
import type { GaWindow } from "@/lib/google-analytics";
import { GoogleAnalytics } from "./GoogleAnalytics";

const ID = "G-AB12CD34EF";
const w = () => window as unknown as GaWindow;
const events = () => (w().dataLayer ?? []).map((e) => Array.from(e as ArrayLike<unknown>)).filter((e) => e[0] === "event");

let host: HTMLDivElement;
let root: Root;
// Słoik cookies zamiast prawdziwego document.cookie (jsdom nie obsługuje atrybutu domain dla localhost).
let jar = new Map<string, string>();
Object.defineProperty(document, "cookie", {
  configurable: true,
  get: () => [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
  set: (raw: string) => {
    const [pair = "", ...attrs] = raw.split(";");
    const [name = "", value = ""] = pair.split("=");
    if (attrs.some((a) => a.trim().toLowerCase() === "max-age=0")) jar.delete(name.trim());
    else jar.set(name.trim(), value);
  },
});
const render = () => act(async () => root.render(<GoogleAnalytics measurementId={ID} />));
const script = () => host.querySelector("[data-script]")?.getAttribute("data-script");

beforeEach(() => {
  pathname = "/kalkulatory";
  window.history.replaceState(null, "", "/kalkulatory?dystans=10#wynik");
  window.localStorage.clear();
  readAnalyticsConsent();
  delete w().dataLayer;
  delete w().gtag;
  jar = new Map();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("GoogleAnalytics", () => {
  it("na serwerze nic nie renderuje", () => {
    expect(renderToStaticMarkup(<GoogleAnalytics measurementId={ID} />)).toBe("");
  });

  it("bez decyzji i po odmowie skrypt się nie ładuje", async () => {
    await render();
    expect(script()).toBeUndefined();
    await act(async () => writeAnalyticsConsent(false));
    expect(script()).toBeUndefined();
    expect(w().gtag).toBeUndefined();
  });

  it("po zgodzie na stronie publicznej: skrypt i odsłona z adresem bez parametrów", async () => {
    await render();
    await act(async () => writeAnalyticsConsent(true));
    expect(script()).toBe(`https://www.googletagmanager.com/gtag/js?id=${ID}`);
    expect(events()).toEqual([["event", "page_view", expect.objectContaining({ page_location: `${window.location.origin}/kalkulatory` })]]);
  });

  it("w panelu nie ładuje się nawet ze zgodą", async () => {
    pathname = "/app/dziennik";
    window.history.replaceState(null, "", "/app/dziennik");
    writeAnalyticsConsent(true);
    await render();
    expect(script()).toBeUndefined();
    expect(events()).toEqual([]);
  });

  it("wycofanie zgody: odmowa analytics_storage, wstrzymanie i usunięcie cookies _ga", async () => {
    writeAnalyticsConsent(true);
    await render();
    jar.set("_ga", "GA1.1.123.456");
    jar.set("_ga_AB12CD34EF", "GS1.1");
    jar.set("motyw", "ciemny");
    await act(async () => writeAnalyticsConsent(false));
    expect(script()).toBeUndefined();
    expect(w()[`ga-disable-${ID}`]).toBe(true);
    const last = Array.from(w().dataLayer?.at(-1) as ArrayLike<unknown>);
    expect(last).toEqual(["consent", "update", { analytics_storage: "denied" }]);
    expect([...jar.keys()]).toEqual(["motyw"]);
  });

  describe("zdarzenia", () => {
    const grant = async () => {
      writeAnalyticsConsent(true);
      await render();
    };
    const named = (name: string) => events().filter((e) => e[1] === name);
    // Strona (pola, linki) obok kontenera Reacta — render czyści zawartość `host`.
    let page: HTMLDivElement;
    beforeEach(() => {
      page = document.createElement("div");
      document.body.append(page);
    });
    afterEach(() => page.remove());

    it("pierwsze wpisanie w kalkulatorze wysyła calculator_use raz na stronę, ze slugiem z adresu", async () => {
      pathname = "/kalkulatory/tempo-czas-dystans";
      window.history.replaceState(null, "", "/kalkulatory/tempo-czas-dystans");
      page.innerHTML = '<main><input id="d" /><select id="s"><option>1</option></select></main>';
      await grant();
      const input = page.querySelector("#d")!;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      page.querySelector("#s")!.dispatchEvent(new Event("change", { bubbles: true }));
      expect(named("calculator_use")).toEqual([["event", "calculator_use", { transport_type: "beacon", calculator_id: "tempo-czas-dystans" }]]);
    });

    it("wyszukiwarka, nagłówek i strony bez kalkulatora — bez zdarzenia", async () => {
      pathname = "/kalkulatory/tempo-czas-dystans";
      window.history.replaceState(null, "", "/kalkulatory/tempo-czas-dystans");
      page.innerHTML = '<header><input id="h" /></header><input id="q" type="search" />';
      await grant();
      page.querySelector("#h")!.dispatchEvent(new Event("input", { bubbles: true }));
      page.querySelector("#q")!.dispatchEvent(new Event("input", { bubbles: true }));
      expect(named("calculator_use")).toEqual([]);
    });

    it("kliknięcie w link do aplikacji albo logowania wysyła zdarzenie; zwykły link — nie", async () => {
      page.innerHTML = '<a id="app" href="/app/plan">Plan</a><a id="in" href="/logowanie">Zaloguj</a><a id="x" href="/poradniki">Poradniki</a>';
      await grant();
      const click = (id: string) => page.querySelector(`#${id}`)!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      for (const id of ["app", "in", "x"]) click(id);
      expect(events().map((e) => e[1]).filter((n) => n !== "page_view")).toEqual(["open_app_click", "login_click"]);
    });

    it("bez zgody — żadnych zdarzeń", async () => {
      pathname = "/kalkulatory/tempo-czas-dystans";
      window.history.replaceState(null, "", "/kalkulatory/tempo-czas-dystans");
      page.innerHTML = '<input id="d" /><a id="app" href="/app">App</a>';
      writeAnalyticsConsent(false);
      await render();
      page.querySelector("#d")!.dispatchEvent(new Event("input", { bubbles: true }));
      page.querySelector("#app")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      expect(events()).toEqual([]);
    });
  });
});
