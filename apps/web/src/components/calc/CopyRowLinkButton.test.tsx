// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyRowLinkButton } from "./CopyRowLinkButton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const props = { url: "https://www.wydolni.pl/tempo/x#km-5", label: "Kopiuj link do wiersza: 5 km", copied: "Skopiowano", failed: "Błąd" };
let root: Root | undefined;

async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<CopyRowLinkButton {...props} />));
  return host;
}

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = "";
});

describe("CopyRowLinkButton", () => {
  it("has an accessible name and an always-mounted empty status region", async () => {
    const host = await mount();
    expect(host.querySelector("button")?.getAttribute("aria-label")).toBe(props.label);
    expect(host.querySelector('[role="status"]')?.textContent).toBe("");
  });
  it("copies the URL with the anchor and announces success", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const host = await mount();
    await act(async () => host.querySelector("button")!.click());
    expect(writeText).toHaveBeenCalledWith(props.url);
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Skopiowano");
  });
  it("announces a failure when the clipboard rejects", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("x")) }, configurable: true });
    const host = await mount();
    await act(async () => host.querySelector("button")!.click());
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Błąd");
  });
});
