import type { Page } from "@playwright/test";

/** Ticks the health-data consent card of the current screen the way a user would (it stays in the test browser). */
export async function grantHealthConsent(page: Page): Promise<void> {
  const enable = page.getByRole("button", { name: "Włącz moduł" });
  await enable.waitFor();
  await page.getByRole("checkbox", { name: /zdrowi/i }).check();
  await enable.click();
  await enable.waitFor({ state: "detached" });
}
