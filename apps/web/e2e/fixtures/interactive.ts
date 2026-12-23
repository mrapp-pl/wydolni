import { test as base, type Page } from "@playwright/test";

// `page.goto()` resolves on the load event, but React attaches its handlers a moment later. On a busy machine a click,
// a typed value or a chosen file in that gap reaches a control that nobody listens to, and the test fails at random.
// Specs that act right after opening a page import `test` from here: `goto` and `reload` also wait for the handlers.

/**
 * Waits until React owns every link and form control in <main> (it keeps an element's props under a `__reactProps$…`
 * key; ready-made HTML inside `dangerouslySetInnerHTML` never gets one) and has run the effects of that render.
 */
export async function waitForInteractive(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const props = (el: Element) => {
      const key = Object.keys(el).find((k) => k.startsWith("__reactProps$"));
      return key ? (el as unknown as Record<string, { dangerouslySetInnerHTML?: unknown }>)[key] : undefined;
    };
    const owned = (el: Element) => {
      if (props(el)) return true;
      let parent = el.parentElement;
      while (parent && !props(parent)) parent = parent.parentElement;
      return !!parent && !!props(parent)?.dangerouslySetInnerHTML;
    };
    return [...document.querySelectorAll("main :is(a[href], button, input, select, textarea)")].every(owned);
  });
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, 0))));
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
