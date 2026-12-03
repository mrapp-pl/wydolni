// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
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
  it("renders nothing on the server so the full list stays usable without JavaScript", () => {
    expect(
      renderToStaticMarkup(<SearchField label="Szukaj" containerId="l" countTemplate="{count}" emptyText="Brak" />),
    ).toBe("");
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
});
