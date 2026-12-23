import { test as base, type Page } from "@playwright/test";

// `page.goto()` resolves on the load event, but React attaches its handlers a moment later. On a busy machine a click,
// a typed value or a chosen file in that gap reaches a control that nobody listens to, and the test fails at random.
// Specs that act right after opening a page import `test` from here: `goto` and `reload` also wait for the handlers.

/** Waits until React owns every form control in <main> (React keeps an element's props under a `__reactProps$…` key). */
export async function waitForInteractive(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const controls = [...document.querySelectorAll("main :is(button, input, select, textarea)")];
    return controls.every((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$")));
  });
}

export const test = base.extend({
  page: async ({ page }, runTest) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);
    page.goto = async (...args) => {
      const response = await goto(...args);
      await waitForInteractive(page);
      return response;
    };
    page.reload = async (...args) => {
      const response = await reload(...args);
      await waitForInteractive(page);
      return response;
    };
    await runTest(page);
  },
});
