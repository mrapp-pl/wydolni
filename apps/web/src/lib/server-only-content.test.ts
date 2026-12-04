// #860: teksty z `@wydolni/ui-tokens/i18n/content` są tylko-serwerowe. Plik z "use client" (i wszystko, co
// importuje słownik `t()`) nie może ich ciągnąć do paczki klienta.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("teksty tylko-serwerowe", () => {
  it("żaden plik klienta nie importuje @wydolni/ui-tokens/i18n/content", () => {
    const offenders = sources(join(__dirname, "..")).filter((file) => {
      const text = readFileSync(file, "utf8");
      return /^["']use client["']/m.test(text) && text.includes("@wydolni/ui-tokens/i18n/content");
    });
    expect(offenders).toEqual([]);
  });

  // #962: te pliki trafiają do paczki stron publicznych (układ albo strona główna) — słownik `t()` ma tam nie jechać.
  it("komponenty klienckie układu i strony głównej nie importują słownika tłumaczeń", () => {
    const files = [
      "components/site/ContentFixLink.tsx",
      "components/site/FixTextLink.tsx",
      "components/ui/Button.tsx",
      "components/site/ResolutionBanner.tsx",
      "components/site/ReturningCard.tsx",
      "components/pwa/InstallCard.tsx",
      "components/pwa/ServiceWorkerRegistration.tsx",
      "components/legal/CookieBanner.tsx",
      "components/legal/CookieSettingsButton.tsx",
      "components/analytics/GoogleAnalytics.tsx",
    ];
    const offenders = files.filter((f) => /from ["']@wydolni\/ui-tokens\/i18n["']/.test(readFileSync(join(__dirname, "..", f), "utf8")));
    expect(offenders).toEqual([]);
  });
});
