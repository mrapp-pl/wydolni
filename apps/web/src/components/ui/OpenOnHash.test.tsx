// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OpenOnHash } from "./OpenOnHash";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let unmount = () => {};
beforeEach(() => {
  Element.prototype.scrollIntoView ??= () => {};
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <>
        <a href="#pole">do pola</a>
        <details id="karta">
          <summary>Karta</summary>
          <input id="pole" aria-label="pole" />
        </details>
        <OpenOnHash />
      </>,
    ),
  );
  unmount = () => {
    act(() => root.unmount());
    host.remove();
  };
});
afterEach(() => {
  unmount();
  window.history.replaceState(null, "", "/");
});
const card = () => document.querySelector("details") as HTMLDetailsElement;

describe("OpenOnHash", () => {
  it("a link to a field inside a closed card opens it and puts the cursor in the field", () => {
    act(() => document.querySelector("a")?.click());
    expect(card().open).toBe(true);
    expect(document.activeElement?.id).toBe("pole");
  });

  it("a hash naming the card opens it without moving focus into a field", () => {
    window.history.replaceState(null, "", "/#karta");
    act(() => void window.dispatchEvent(new HashChangeEvent("hashchange")));
    expect(card().open).toBe(true);
    expect(document.activeElement?.id).not.toBe("pole");
  });
});

it("waits for a target that appears later (content behind a consent gate)", async () => {
  unmount();
  window.history.replaceState(null, "", "/#pozniej");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<OpenOnHash />));
  const input = document.createElement("input");
  input.id = "pozniej";
  document.body.append(input);
  await new Promise((r) => setTimeout(r, 0));
  expect(document.activeElement).toBe(input);
  input.remove();
  unmount = () => {
    act(() => root.unmount());
    host.remove();
  };
});
