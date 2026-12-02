// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { afterEach, describe, expect, it } from "vitest";
import { RunWalkIcsTool } from "../plan/RunWalkIcsTool";
import { WeeklySlotsTool } from "./WeeklySlotsTool";

const messages = pickMessages(["plans.zero5k.ics", "plan.monthGenitive"]);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function uncheckAllAndSubmit(host: HTMLElement) {
  const boxes = Array.from(host.querySelectorAll<HTMLInputElement>("fieldset input[type=checkbox]"));
  for (const box of boxes) if (box.checked) await act(async () => box.click());
  await act(async () => {
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

describe("błędy narzędzi kalendarza są ogłaszane jako alert (#1408)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  for (const [name, Tool] of [
    ["WeeklySlotsTool", () => <WeeklySlotsTool />],
    ["RunWalkIcsTool", () => <RunWalkIcsTool messages={messages} />],
  ] as const) {
    it(`${name}: brak wybranych dni → komunikat z role="alert"`, async () => {
      const host = document.createElement("div");
      document.body.append(host);
      await act(async () => createRoot(host).render(<Tool />));
      expect(host.querySelector('[role="alert"]')?.textContent).toBe("");
      await uncheckAllAndSubmit(host);
      const alerts = host.querySelectorAll('[role="alert"]');
      expect(alerts).toHaveLength(1);
      expect(alerts[0]!.textContent!.length).toBeGreaterThan(0);
      expect(alerts[0]!.closest('[role="status"], [aria-live]')).toBeNull();
    });
  }
});
