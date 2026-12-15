// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WhyTargetSheet } from "../nutrition/WhyTargetSheet";
import type { DayModel } from "../nutrition/model";
import { DaySheet } from "./DaySheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute("open", "");
});

beforeEach(() => {
  // jsdom has no modal <dialog>: record the call so "modal" (what traps Tab natively) is asserted, not assumed.
  showModal.mockClear();
  HTMLDialogElement.prototype.showModal = showModal;
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(node));
  return host;
}

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" id="trigger" onClick={() => setOpen(true)}>
        Otwórz
      </button>
      <DaySheet open={open} onClose={() => setOpen(false)} title="sobota, 5 grudnia" closeLabel="Zamknij">
        <a href="/x">Link</a>
      </DaySheet>
    </>
  );
}

const trigger = (host: HTMLElement) => host.querySelector<HTMLButtonElement>("#trigger")!;
const closeButton = (host: HTMLElement) => host.querySelector<HTMLButtonElement>('button[aria-label="Zamknij"]')!;

describe("DaySheet focus", () => {
  it("opens modally and moves focus to the close button", () => {
    const host = mount(<Harness />);
    trigger(host).focus();
    act(() => trigger(host).click());
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(closeButton(host));
  });

  it("returns focus to the trigger after the close button, Escape and the backdrop", () => {
    const host = mount(<Harness />);
    const dialog = () => host.querySelector("dialog") as HTMLDialogElement;
    const openIt = () => {
      trigger(host).focus();
      act(() => trigger(host).click());
      expect(document.activeElement).toBe(closeButton(host));
    };
    openIt();
    act(() => closeButton(host).click());
    expect(dialog().hasAttribute("open")).toBe(false);
    expect(document.activeElement).toBe(trigger(host));

    openIt();
    act(() => void dialog().dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(document.activeElement).toBe(trigger(host));

    openIt();
    act(() => dialog().click());
    expect(document.activeElement).toBe(trigger(host));
  });

  it("does not throw when the opener is gone on close", () => {
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const sheet = (open: boolean) => (
      <DaySheet open={open} onClose={() => {}} title="x" closeLabel="Zamknij">
        <p>a</p>
      </DaySheet>
    );
    outside.focus();
    act(() => root!.render(sheet(true)));
    outside.remove();
    expect(() => act(() => root!.render(sheet(false)))).not.toThrow();
  });

  it("keeps the close button first in tab order and the dialog labelled by its title", () => {
    const host = mount(<Harness />);
    act(() => trigger(host).click());
    const dialog = host.querySelector("dialog") as HTMLDialogElement;
    const focusable = [...dialog.querySelectorAll<HTMLElement>("button, a[href]")];
    expect(focusable[0]).toBe(closeButton(host));
    expect(dialog.getAttribute("aria-labelledby")).toBe(dialog.querySelector("h2")?.id);
  });
});

describe("WhyTargetSheet focus", () => {
  const model = { target: null, kind: "easy", kindSource: "default", runKm: 0, runSource: "none", energySource: "manual", weightKg: null } as unknown as DayModel;

  it("moves focus into the sheet on open and back to the link on close", () => {
    const host = mount(<WhyTargetSheet model={model} />);
    const link = host.querySelector<HTMLButtonElement>("button[aria-haspopup=dialog]")!;
    link.focus();
    act(() => link.click());
    expect(showModal).toHaveBeenCalledTimes(1);
    const dialog = host.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.tagName).toBe("BUTTON");
    act(() => (document.activeElement as HTMLButtonElement).click());
    expect(document.activeElement).toBe(link);
  });
});
