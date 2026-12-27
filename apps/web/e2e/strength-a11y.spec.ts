import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// axe-core on the strength screens (#2005): athlete empty state, editor empty state, editor with a plan,
// athlete session with a ticked set, coach execution view. Local mode, no login.
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function violations(page: Page): Promise<string[]> {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    type V = { id: string; impact: string | null; nodes: { target: unknown[] }[] };
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: V[] }> } }).axe;
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" ; ")}`);
  });
}

const variants = [
  { name: "phone light", viewport: { width: 390, height: 844 }, colorScheme: "light" as const },
  { name: "desktop dark", viewport: { width: 1280, height: 800 }, colorScheme: "dark" as const },
];

for (const v of variants) {
  test.describe(`strength axe (${v.name})`, () => {
    test.use({ viewport: v.viewport, colorScheme: v.colorScheme });

    test("empty states, editor, athlete session, execution view", async ({ page }) => {
      await page.goto("/app/silownia");
      await expect(page.getByRole("heading", { name: "Nie masz jeszcze planu siłowego" })).toBeVisible();
      expect(await violations(page), "athlete empty").toEqual([]);

      await page.getByRole("link", { name: "Napisz plan" }).click();
      await expect(page.getByRole("heading", { name: "Nie ma jeszcze planu siłowego" })).toBeVisible();
      expect(await violations(page), "editor empty").toEqual([]);

      await page.getByLabel("Nazwa planu").fill("Siła zimą");
      await page.getByRole("button", { name: "Utwórz plan" }).click();
      await expect(page.getByRole("button", { name: "Dodaj trening" })).toBeVisible();
      if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
        await page.getByRole("button", { name: "Dodaj trening" }).click();
      }
      await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
      const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
      await row.locator('input[data-field="exercise"]').fill("Hip thrust");
      await row.locator('input[data-field="repsText"]').fill("8+8");
      await row.locator('input[data-field="sets"]').fill("2");
      await row.locator('input[data-field="rir"]').fill("rir2");
      await row.locator('input[data-field="tempo"]').fill("2011");
      await row.locator('input[data-field="restText"]').fill("(30s)150s");
      const more = row.getByRole("button", { name: /Komentarz i film/ });
      if (await more.isVisible()) await more.click(); // phone: comment and video sit behind a disclosure
      await row.locator('input[data-field="coachComment"]').fill("Pauza na górze");
      await row.locator('input[data-field="coachComment"]').blur();
      expect(await violations(page), "editor with a plan").toEqual([]);

      // Invalid notation shows an error state.
      await row.locator('input[data-field="rir"]').fill("abc");
      await row.locator('input[data-field="rir"]').blur();
      expect(await violations(page), "editor invalid notation").toEqual([]);
      await row.locator('input[data-field="rir"]').fill("rir2");
      await row.locator('input[data-field="rir"]').blur();

      await page.goto("/app/silownia");
      await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();
      expect(await violations(page), "athlete session").toEqual([]);
      await page.getByRole("button", { name: /zgodnie z planem$/ }).first().click();
      await expect(page.getByText("Zrobione zgodnie z planem").first()).toBeVisible();
      expect(await violations(page), "athlete set done").toEqual([]);

      await page.goto("/app/trener/silowy/wykonanie");
      await expect(page.getByText("Hip thrust").first()).toBeVisible();
      expect(await violations(page), "execution view").toEqual([]);
    });
  });
}
