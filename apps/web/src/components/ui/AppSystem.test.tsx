// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DaySheet } from "./DaySheet";
import { PortionSlider } from "./PortionSlider";
import { StepFlow } from "./StepFlow";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(node));
  return host;
}

describe("PortionSlider", () => {
  const base = { label: "Ryż", decreaseLabel: "Mniej", increaseLabel: "Więcej" };

  it("shows a labelled value and 44 px step buttons", () => {
    const html = renderToStaticMarkup(<PortionSlider {...base} value={150} onChange={() => {}} />);
    expect(html).toContain("150 g");
    expect(html).toContain('type="range"');
    expect(html).toContain('step="10"');
    expect(html).toContain("size-11");
    expect(html).toContain('aria-label="Mniej"');
  });

  it("buttons move by 10 g on the grid and disable at the bounds", () => {
    const onChange = vi.fn();
    const host = mount(<PortionSlider {...base} value={137} max={140} onChange={onChange} />);
    const [minus, plus] = Array.from(host.querySelectorAll("button"));
    act(() => minus.click());
    expect(onChange).toHaveBeenLastCalledWith(130);
    act(() => plus.click());
    expect(onChange).toHaveBeenLastCalledWith(140);
    const atMax = mount(<PortionSlider {...base} value={140} max={140} onChange={onChange} />);
    expect((atMax.querySelectorAll("button")[1] as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("StepFlow", () => {
  it("shows text progress, marks and one heading", () => {
    const html = renderToStaticMarkup(
      <StepFlow step={2} total={4} progressLabel="Krok 2 z 4" title="Jaki jest Twój cel?" hint="Zmienisz to później">
        <p>pole</p>
      </StepFlow>,
    );
    expect(html).toContain("2 / 4");
    expect(html).toContain('aria-label="Krok 2 z 4"');
    expect(html.match(/data-step-mark="done"/g)).toHaveLength(2);
    expect(html.match(/data-step-mark="todo"/g)).toHaveLength(2);
    expect(html.match(/<h2/g)).toHaveLength(1);
  });

  it("clamps an out-of-range step", () => {
    expect(renderToStaticMarkup(<StepFlow step={9} total={3} progressLabel="x" title="t" />)).toContain("3 / 3");
  });
});

describe("DaySheet", () => {
  // jsdom has no <dialog> modal API.
  const patch = () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
    };
  };

  it("opens as a modal dialog named by its title and closes on Escape, backdrop and button", () => {
    patch();
    const onClose = vi.fn();
    const host = mount(
      <DaySheet open onClose={onClose} title="sobota, 5 grudnia" closeLabel="Zamknij">
        <p>treść</p>
      </DaySheet>,
    );
    const dialog = host.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.getAttribute("aria-labelledby")).toBe(host.querySelector("h2")?.id);
    act(() => {
      dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => dialog.click());
    expect(onClose).toHaveBeenCalledTimes(2);
    act(() => (host.querySelector('button[aria-label="Zamknij"]') as HTMLButtonElement).click());
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("stays closed until opened", () => {
    patch();
    const host = mount(
      <DaySheet open={false} onClose={() => {}} title="x" closeLabel="Zamknij">
        <p>a</p>
      </DaySheet>,
    );
    expect(host.querySelector("dialog")?.hasAttribute("open")).toBe(false);
  });
});
