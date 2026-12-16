// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StrengthCopyText } from "./StrengthCopyText";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TEXT = "Siła zimą · Tydz. 2 · Trening A\n1. Przysiad 3 × 8 · 60 kg";

async function renderWith(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthCopyText text={TEXT} />));
  const button = [...host.querySelectorAll("button")].find((b) => b.textContent === "Kopiuj jako tekst") as HTMLButtonElement;
  await act(async () => button.click());
  return host;
}

describe("StrengthCopyText (#2195)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("copies the session text and says so", async () => {
    const writeText = vi.fn(async () => undefined);
    const host = await renderWith(writeText);
    expect(writeText).toHaveBeenCalledWith(TEXT);
    expect(host.querySelector("[role=status]")?.textContent).toBe("Skopiowano. Wklej trening w wiadomości.");
    expect(host.querySelector("textarea")).toBeNull();
  });

  it("blocked clipboard: an honest note and the text in a field to copy by hand", async () => {
    const host = await renderWith(async () => {
      throw new Error("denied");
    });
    expect(host.querySelector("[role=status]")?.textContent).toContain("Nie udało się skopiować.");
    const field = host.querySelector("textarea");
    expect(field?.value).toBe(TEXT);
    expect(field?.readOnly).toBe(true);
    expect(host.querySelector(`label[for="${field?.id}"]`)?.textContent).toBe("Trening jako tekst");
  });
});
