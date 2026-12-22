// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { PanelShortcuts } from "./PanelShortcuts";
import { OPEN_JUMP_EVENT, SHORTCUTS_OFF_KEY, panelKeyAction } from "./shortcuts";

const key = (k: string, over: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null }> = {}) => ({
  key: k, ctrlKey: false, metaKey: false, altKey: false, target: document.body, ...over,
});

describe("panelKeyAction (#2175)", () => {
  it("maps n / t / w to the add forms, ? to help and / to the quick jump", () => {
    expect(panelKeyAction(key("n"))).toEqual({ kind: "go", href: "/app/zywienie?focus=meal" });
    expect(panelKeyAction(key("t"))).toEqual({ kind: "go", href: "/app/dziennik#dodaj" });
    expect(panelKeyAction(key("w"))).toEqual({ kind: "go", href: "/app/zywienie#waga" });
    expect(panelKeyAction(key("?"))).toEqual({ kind: "help" });
    expect(panelKeyAction(key("/"))).toEqual({ kind: "jump" });
    expect(panelKeyAction(key("x"))).toBeNull();
  });

  it("ignores modifiers, composing and every typing target", () => {
    expect(panelKeyAction(key("n", { ctrlKey: true }))).toBeNull();
    expect(panelKeyAction(key("n", { metaKey: true }))).toBeNull();
    expect(panelKeyAction(key("n", { altKey: true }))).toBeNull();
    expect(panelKeyAction({ ...key("n"), isComposing: true })).toBeNull();
    for (const html of ["<input />", "<textarea></textarea>", "<select><option>a</option></select>", "<div contenteditable='true'><span>x</span></div>"]) {
      const host = document.createElement("div");
      host.innerHTML = html;
      document.body.append(host);
      const target = host.querySelector("span") ?? host.firstElementChild;
      expect(panelKeyAction(key("n", { target }))).toBeNull();
      host.remove();
    }
  });
});

function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(node));
  return { host, unmount: () => act(() => root.unmount()) };
}
const press = (k: string, target: EventTarget = window) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  });

HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute("open");
};

describe("PanelShortcuts", () => {
  it("navigates on a shortcut and fires the jump event on /", () => {
    push.mockClear();
    const m = mount(<PanelShortcuts />);
    press("t");
    expect(push).toHaveBeenCalledWith("/app/dziennik#dodaj");
    const onJump = vi.fn();
    window.addEventListener(OPEN_JUMP_EVENT, onJump);
    press("/");
    expect(onJump).toHaveBeenCalledTimes(1);
    window.removeEventListener(OPEN_JUMP_EVENT, onJump);
    m.unmount();
  });

  it("n keeps the day that is open on the nutrition screen, and means today from elsewhere", () => {
    push.mockClear();
    window.history.replaceState(null, "", "/app/zywienie?day=2026-12-21#waga");
    const m = mount(<PanelShortcuts />);
    press("n");
    expect(push).toHaveBeenLastCalledWith("/app/zywienie?day=2026-12-21&focus=meal");
    press("w");
    expect(window.location.search + window.location.hash).toBe("?day=2026-12-21#waga");
    window.history.replaceState(null, "", "/app/kalendarz?day=2026-12-21");
    press("n");
    expect(push).toHaveBeenLastCalledWith("/app/zywienie?focus=meal");
    window.history.replaceState(null, "", "/");
    m.unmount();
  });

  it("does nothing while typing in a field", () => {
    push.mockClear();
    const m = mount(
      <>
        <PanelShortcuts />
        <input aria-label="pole" />
      </>,
    );
    press("n", m.host.querySelector("input") as HTMLInputElement);
    expect(push).not.toHaveBeenCalled();
    m.unmount();
  });

  it("on the target screen it changes only the hash, and a second press announces it again", () => {
    push.mockClear();
    window.history.replaceState(null, "", "/app/dziennik");
    const m = mount(<PanelShortcuts />);
    press("t");
    expect(window.location.hash).toBe("#dodaj");
    const onHash = vi.fn();
    window.addEventListener("hashchange", onHash);
    onHash.mockClear();
    press("t");
    expect(onHash).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    window.removeEventListener("hashchange", onHash);
    window.history.replaceState(null, "", "/");
    m.unmount();
  });

  it("can be turned off on the device (WCAG 2.1.4) and back on from the ? list", () => {
    push.mockClear();
    window.localStorage.setItem(SHORTCUTS_OFF_KEY, "1");
    const m = mount(<PanelShortcuts />);
    press("t");
    expect(push).not.toHaveBeenCalled();
    press("?");
    const box = m.host.querySelector<HTMLInputElement>("dialog input[type=checkbox]");
    expect(box?.checked).toBe(false);
    act(() => box?.click());
    expect(window.localStorage.getItem(SHORTCUTS_OFF_KEY)).toBeNull();
    act(() => m.host.querySelector("dialog")?.removeAttribute("open"));
    press("t");
    expect(push).toHaveBeenCalledWith("/app/dziennik#dodaj");
    m.unmount();
  });

  it("? opens the list of shortcuts", () => {
    const m = mount(<PanelShortcuts />);
    press("?");
    const dialog = m.host.querySelector("dialog");
    expect(dialog?.hasAttribute("open")).toBe(true);
    expect(dialog?.textContent).toContain("Skróty klawiszowe");
    expect(dialog?.textContent).toContain("Dodaj posiłek");
    m.unmount();
  });
});
