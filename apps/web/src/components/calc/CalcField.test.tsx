// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { CalcField, CalcLayout } from "./fields";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

function mount(value: string, valid: boolean) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<CalcField label="Czas" value={value} onChange={() => {}} error="Wpisz czas" valid={valid} />));
  return host;
}

describe("CalcField — błąd dla czytnika ekranu", () => {
  it("w trakcie pisania (bez opuszczenia pola) nie ma alertu", () => {
    const host = mount("1:4", false);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.querySelector("input")?.getAttribute("aria-invalid")).toBeNull();
  });

  it("po opuszczeniu pola z błędną wartością jest alert i aria-invalid", () => {
    const host = mount("1:4", false);
    const input = host.querySelector("input") as HTMLInputElement;
    act(() => {
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Wpisz czas");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("poprawna wartość po opuszczeniu pola — bez alertu", () => {
    const host = mount("1:45:00", true);
    act(() => {
      host.querySelector("input")?.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it("alert jest powiązany z polem przez aria-describedby", () => {
    const host = mount("1:4", false);
    const input = host.querySelector("input") as HTMLInputElement;
    act(() => {
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    const alert = host.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.id).not.toBe("");
    expect(input.getAttribute("aria-describedby")?.split(" ")).toContain(alert.id);
  });
});

describe("CalcLayout — wynik dla czytnika ekranu", () => {
  it("region wyniku jest aria-live=polite, a pola nie", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<CalcLayout inputs={<input aria-label="pole" />} result={<p>Wynik</p>} />));
    const live = host.querySelector("[aria-live=polite]") as HTMLElement;
    expect(live.textContent).toBe("Wynik");
    expect(live.querySelector("input")).toBeNull();
  });
});

describe("CalcField — klawiatura (#883)", () => {
  it("domyślnie Dalej, a ostatnie pole ma Gotowe", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <>
          <CalcField label="A" value="1" onChange={() => {}} error="x" valid />
          <CalcField label="B" value="2" onChange={() => {}} error="x" valid last />
        </>,
      ),
    );
    const [a, b] = Array.from(host.querySelectorAll("input"));
    expect(a?.getAttribute("enterkeyhint")).toBe("next");
    expect(b?.getAttribute("enterkeyhint")).toBe("done");
  });
});
