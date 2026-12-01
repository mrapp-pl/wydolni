import { defineConfig } from "@playwright/test";

// Smoke e2e stron publicznych: `pnpm --filter @wydolni/web build`, potem `pnpm --filter @wydolni/web e2e`.
// Bez logowania i bez Supabase. Lokalnie można wskazać przeglądarkę: CHROMIUM_PATH=/ścieżka/do/chromium.
// Przeglądarka: E2E_BROWSER=chromium (domyślnie) | firefox | webkit | all. Firefox i WebKit wymagają
// `pnpm exec playwright install firefox webkit`; domyślny przebieg (i CI) zostaje na Chromium.
const browser = process.env.E2E_BROWSER ?? "chromium";
// Tylko `browserName` — viewport, motyw i reszta zostają jak w testach (domyślnie telefon 360 px).
const all = {
  chromium: { name: "chromium", use: { browserName: "chromium" as const } },
  firefox: { name: "firefox", use: { browserName: "firefox" as const } },
  webkit: { name: "webkit", use: { browserName: "webkit" as const } },
};
const projects = browser === "all" ? Object.values(all) : [all[browser as keyof typeof all] ?? all.chromium];

export default defineConfig({
  projects,
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 360, height: 740 },
    trace: "off",
    launchOptions: process.env.CHROMIUM_PATH && browser === "chromium" ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: "pnpm exec next start -p 3100 -H 127.0.0.1",
    url: "http://127.0.0.1:3100/",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
