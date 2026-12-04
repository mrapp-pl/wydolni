// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { Field } from "./Field";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Field reveal (#885)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("przełącza password ↔ text, zachowuje wartość i autoComplete, a nazwa przycisku zawsze zawiera jego widoczny tekst", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () =>
      createRoot(host).render(<Field label="Hasło" type="password" autoComplete="new-password" defaultValue="abc12345" reveal />),
    );
    const input = host.querySelector("input") as HTMLInputElement;
    const button = host.querySelector("button") as HTMLButtonElement;
    expect(input.type).toBe("password");
    expect(button.hasAttribute("aria-pressed")).toBe(false);
    expect(button.getAttribute("aria-label")).toBe("Pokaż hasło");
    expect(button.getAttribute("aria-label")).toContain(button.textContent ?? "");
    await act(async () => button.click());
    expect(input.type).toBe("text");
    expect(input.value).toBe("abc12345");
    expect(input.autocomplete).toBe("new-password");
    expect(button.hasAttribute("aria-pressed")).toBe(false);
    expect(button.getAttribute("aria-label")).toBe("Ukryj hasło");
    expect(button.getAttribute("aria-label")).toContain(button.textContent ?? "");
    await act(async () => button.click());
    expect(input.type).toBe("password");
  });

  it("bez reveal nie ma przycisku", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<Field label="E-mail" type="email" />));
    expect(host.querySelector("button")).toBeNull();
  });
});

describe("Field: oznaczenie pól", () => {
  it("marker „required” dodaje „(wymagane)” w etykiecie i aria-required", () => {
    const html = renderToStaticMarkup(<Field label="E-mail" marker="required" />);
    expect(html).toContain("(wymagane)");
    expect(html).toContain('aria-required="true"');
  });

  it("marker „optional” dodaje „(opcjonalnie)” bez aria-required", () => {
    const html = renderToStaticMarkup(<Field label="Nazwa" marker="optional" />);
    expect(html).toContain("(opcjonalnie)");
    expect(html).not.toContain("aria-required");
  });

  it("bez markera etykieta zostaje bez zmian", () => {
    const html = renderToStaticMarkup(<Field label="Nazwa" />);
    expect(html).not.toContain("wymagane");
    expect(html).not.toContain("opcjonalnie");
  });
});

describe("Field numeric keyboard behaviour (#883)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  async function mountField(node: React.ReactElement) {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(node));
    return host.querySelector("input") as HTMLInputElement;
  }

  it("numeric: focus selects the value, caller onFocus still runs, enterKeyHint is next", async () => {
    let called = 0;
    const input = await mountField(<Field label="Czas" numeric defaultValue="4:30" onFocus={() => { called += 1; }} />);
    expect(input.getAttribute("enterkeyhint")).toBe("next");
    await act(async () => input.focus());
    expect(called).toBe(1);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(4);
  });

  it("numeric: the caller can set enterKeyHint to done", async () => {
    const input = await mountField(<Field label="Czas" numeric enterKeyHint="done" />);
    expect(input.getAttribute("enterkeyhint")).toBe("done");
  });

  it("non-numeric: no selection on focus and no enterKeyHint", async () => {
    const input = await mountField(<Field label="Imię" defaultValue="Anna" />);
    await act(async () => input.focus());
    expect(input.getAttribute("enterkeyhint")).toBeNull();
    expect(input.selectionStart).toBe(input.selectionEnd);
  });
});
