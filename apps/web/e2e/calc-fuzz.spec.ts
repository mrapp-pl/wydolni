import { expect, test } from "@playwright/test";

// Odporność kalkulatorów i narzędzi na śmieciowe dane: do każdego widocznego pola tekstowego/liczbowego
// wpisujemy kolejno „abc”, „-5”, „0”, „999999999” i „99:99:99”, wysyłamy formularz (Enter) i sprawdzamy,
// że strona nie rzuca błędu JS i nie pokazuje NaN, Infinity, undefined ani „4:60”.
// Bez sieci, kont i sekretów. Telefon (375 px) — ten sam kod co na desktopie.
test.use({ viewport: { width: 375, height: 740 } });

const BAD_TEXT = /\bNaN\b|\bInfinity\b|\bundefined\b|\[object Object\]|(?<!„)\b\d{1,2}:60\b(?!”)/;
const GARBAGE = ["abc", "-5", "0", "999999999", "99:99:99"];

async function toolPaths(request: import("@playwright/test").APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
  return paths.filter((p) => p.startsWith("/kalkulatory/") || p.startsWith("/narzedzia/"));
}

test("kalkulatory i narzędzia: śmieciowe dane nie dają błędów JS, NaN ani „4:60”", async ({ page, request }) => {
  test.setTimeout(420_000);
  const paths = await toolPaths(request);
  expect(paths.length).toBeGreaterThan(20);
  const problems: string[] = [];
  const errors: string[] = [];
  let exercised = 0;
  page.on("pageerror", (e) => errors.push(e.message));

  for (const path of paths) {
    await page.goto(path, { waitUntil: "load" });
    for (const value of GARBAGE) {
      errors.length = 0;
      // Wszystko w jednym przebiegu w przeglądarce (bez oczekiwania na znikające pola): wartość
      // wstawiona natywnym setterem + zdarzenie input (tak widzi ją React), potem wysłanie formularza.
      const filled = await page.evaluate(async (v) => {
        const sel = "main input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]):not([type=date]):not([type=range]):not([readonly]):not([disabled])";
        const list = [...document.querySelectorAll<HTMLInputElement>(sel)].filter((el) => el.offsetParent !== null).slice(0, 8);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        for (const el of list) {
          if (!el.isConnected) continue;
          setter.call(el, el.type === "number" && Number.isNaN(Number(v)) ? "" : v);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        await new Promise((r) => setTimeout(r, 50));
        list[0]?.form?.requestSubmit();
        await new Promise((r) => setTimeout(r, 100));
        return list.length;
      }, value);
      if (filled === 0) break;
      if (value === GARBAGE[0]) exercised++;
      const bad = (await page.locator("main").innerText()).match(BAD_TEXT);
      if (bad) problems.push(`${path} [${value}]: w tekście „${bad[0]}”`);
      if (errors.length > 0) problems.push(`${path} [${value}]: błąd JS: ${errors[0]}`);
    }
  }
  // straż przed pustym zielonym testem: pola muszą być naprawdę wypełniane na większości stron
  expect(exercised).toBeGreaterThan(paths.length / 2);
  expect(problems, problems.join("\n")).toEqual([]);
});
