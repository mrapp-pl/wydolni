// @vitest-environment jsdom
import { act } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { Breadcrumbs } from "./Breadcrumbs";
import { Disclosure } from "./Disclosure";
import { SearchField } from "./SearchField";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Disclosure", () => {
  it("keeps the content in the HTML while collapsed and has a 44 px summary", () => {
    const html = renderToStaticMarkup(<Disclosure summary="Jak liczymy">Treść metodyki</Disclosure>);
    expect(html).toContain("<details");
    expect(html).not.toContain(" open");
    expect(html).toContain("Treść metodyki");
    expect(html).toContain("min-h-11");
  });

  it("can start open", () => {
    expect(renderToStaticMarkup(<Disclosure summary="A" defaultOpen>B</Disclosure>)).toContain("open");
  });
});

describe("Breadcrumbs", () => {
  const crumbs = [
    { name: "Wydolni", path: "/" },
    { name: "Poradniki", path: "/poradniki" },
    { name: "Jak zacząć", path: "/poradniki/jak-zaczac" },
  ];

  it("links every crumb but the last, which is the current page", () => {
    const html = renderToStaticMarkup(<Breadcrumbs crumbs={crumbs} label="Okruszki" />);
    expect(html).toContain('aria-label="Okruszki"');
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html).toContain('aria-current="page"');
    expect(html).not.toContain('href="/poradniki/jak-zaczac"');
  });

  it("renders nothing for a single crumb", () => {
    expect(renderToStaticMarkup(<Breadcrumbs crumbs={crumbs.slice(0, 1)} label="x" />)).toBe("");
  });
});

describe("SearchField", () => {
  it("keeps its place, unseen, before JavaScript runs, so the links below do not move under the finger", async () => {
    const field = <SearchField label="Szukaj" containerId="l" countTemplate="{count}" emptyText="Brak" />;
    const host = document.createElement("div");
    document.body.append(host);
    host.innerHTML = renderToString(field);
    const box = host.querySelector('[role="search"]')!;
    expect(box.classList.contains("invisible")).toBe(true);
    expect(box.classList.contains("noscript:hidden")).toBe(true);
    expect(host.querySelector("input")!.disabled).toBe(true);
    await act(async () => {
      hydrateRoot(host, field);
    });
    expect(host.querySelector('[role="search"]')).toBe(box);
    expect(box.classList.contains("invisible")).toBe(false);
    expect(host.querySelector("input")!.disabled).toBe(false);
  });

  it("hides non-matching items (ignoring case and Polish letters) and announces the count", async () => {
    const list = document.createElement("ul");
    list.id = "list";
    list.innerHTML =
      '<li data-search-text="Łatwy bieg">a</li><li data-search-text="Interwały">b</li><li data-search-text="Bieg długi">c</li>';
    const host = document.createElement("div");
    document.body.append(list, host);
    await act(async () =>
      createRoot(host).render(
        <SearchField label="Szukaj" containerId="list" countTemplate="Znaleziono: {count}" emptyText="Brak wyników" />,
      ),
    );
    const input = host.querySelector("input") as HTMLInputElement;
    const setValue = (v: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    await act(async () => setValue("latwy"));
    const items = Array.from(list.querySelectorAll("li"));
    expect(items.map((li) => li.hidden)).toEqual([false, true, true]);
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Znaleziono: 1");
    await act(async () => setValue("zzz"));
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Brak wyników");
    await act(async () => setValue(""));
    expect(items.every((li) => !li.hidden)).toBe(true);
    expect(host.querySelector('[role="status"]')?.textContent).toBe("");
  });

  it("hides empty sections and decorative blocks, and opens a collapsed <details> holding a match", async () => {
    const wrap = document.createElement("div");
    wrap.innerHTML =
      '<div data-search-hide id="intro">Start</div><div id="list">' +
      '<section data-search-section id="s1"><details id="d"><summary>więcej</summary><ul><li data-search-text="Taper">t</li></ul></details></section>' +
      '<section data-search-section id="s2"><ul><li data-search-text="Buty">b</li></ul></section></div>';
    const host = document.createElement("div");
    document.body.append(wrap, host);
    await act(async () =>
      createRoot(host).render(<SearchField label="Szukaj" containerId="list" countTemplate="{count}" emptyText="Brak" />),
    );
    const input = host.querySelector("input") as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, "taper");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect((wrap.querySelector("#intro") as HTMLElement).hidden).toBe(true);
    expect((wrap.querySelector("#s2") as HTMLElement).hidden).toBe(true);
    expect((wrap.querySelector("#s1") as HTMLElement).hidden).toBe(false);
    expect((wrap.querySelector("#d") as HTMLDetailsElement).open).toBe(true);
    await act(async () => {
      setter.call(input, "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect((wrap.querySelector("#intro") as HTMLElement).hidden).toBe(false);
    expect((wrap.querySelector("#s2") as HTMLElement).hidden).toBe(false);
  });
});
