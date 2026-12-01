// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(onCancel: () => void) {
  HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () =>
    createRoot(host).render(<ConfirmDialog open message="Usunąć trening?" onConfirm={() => undefined} onCancel={onCancel} />),
  );
  return host.querySelector("dialog") as HTMLDialogElement;
}

describe("ConfirmDialog (#881)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("dotknięcie marginesu wewnątrz okna nie anuluje", async () => {
    const onCancel = vi.fn();
    const dialog = await render(onCancel);
    await act(async () => (dialog.firstElementChild as HTMLElement).click());
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("kliknięcie w tło (sam dialog) anuluje", async () => {
    const onCancel = vi.fn();
    const dialog = await render(onCancel);
    await act(async () => dialog.click());
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("okno ma opis z treścią pytania", async () => {
    const dialog = await render(() => undefined);
    const id = dialog.getAttribute("aria-describedby");
    expect(id).toBeTruthy();
    expect(document.getElementById(id as string)?.textContent).toBe("Usunąć trening?");
  });

  it("okno ma nazwę dostępną z treści pytania (#1169)", async () => {
    const dialog = await render(() => undefined);
    const id = dialog.getAttribute("aria-labelledby");
    expect(id).toBeTruthy();
    expect(document.getElementById(id as string)?.textContent).toBe("Usunąć trening?");
  });
});
