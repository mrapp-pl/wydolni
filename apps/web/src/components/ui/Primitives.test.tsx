import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";
import { Disclosure } from "./Disclosure";
import { Icon } from "./Icon";
import { Logo, LogoMark } from "./Logo";
import { PageHeader } from "./PageHeader";
import { Section } from "./Section";

describe("Button", () => {
  it("defaults to type=button so it never submits a form by accident", () => {
    expect(renderToStaticMarkup(<Button>Zapisz</Button>)).toContain('type="button"');
  });

  it("loading disables the button, sets aria-busy and adds a screen-reader label", () => {
    const html = renderToStaticMarkup(<Button loading>Zapisz</Button>);
    expect(html).toContain("disabled");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("sr-only");
  });

  it("is not busy by default", () => {
    const html = renderToStaticMarkup(<Button>Zapisz</Button>);
    expect(html).not.toContain("aria-busy");
    expect(html).not.toContain("sr-only");
  });
});

describe("Icon", () => {
  it("is decorative: hidden from assistive tech and not focusable", () => {
    const html = renderToStaticMarkup(<Icon name="plan" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain('stroke="currentColor"');
  });

  it("honours size", () => {
    expect(renderToStaticMarkup(<Icon name="today" size={16} />)).toContain('width="16"');
  });
});

describe("Logo", () => {
  it("mark is decorative and uses the accent token", () => {
    const html = renderToStaticMarkup(<LogoMark />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("var(--accent)");
  });

  it("wordmark keeps the app name as real text", () => {
    expect(renderToStaticMarkup(<Logo />)).toContain("Wydolni");
  });
});

describe("PageHeader and Section", () => {
  it("PageHeader renders one h1 with the lead and action", () => {
    const html = renderToStaticMarkup(<PageHeader title="Dziennik" lead="Twoje biegi" action={<button>Dodaj</button>} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Dziennik");
    expect(html).toContain("Twoje biegi");
    expect(html).toContain("Dodaj");
  });

  it("PageHeader decor adds the decorative lanes, hidden from assistive tech", () => {
    const html = renderToStaticMarkup(<PageHeader title="Dziennik" decor />);
    expect(html).toContain('aria-hidden="true"');
  });

  it("Section renders an h2 and its children", () => {
    const html = renderToStaticMarkup(
      <Section title="Tydzień" lead="Podsumowanie">
        <p>treść</p>
      </Section>,
    );
    expect(html).toMatch(/<h2[^>]*>Tydzień<\/h2>/);
    expect(html).toContain("Podsumowanie");
    expect(html).toContain("<p>treść</p>");
  });
});

describe("Disclosure", () => {
  it("is collapsed by default but keeps the content in the markup", () => {
    const html = renderToStaticMarkup(<Disclosure summary="Więcej">ukryte</Disclosure>);
    expect(html).toContain("<details");
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain("ukryte");
  });

  it("defaultOpen opens it and the summary is a 44 px target", () => {
    const html = renderToStaticMarkup(
      <Disclosure summary="Więcej" defaultOpen>
        x
      </Disclosure>,
    );
    expect(html).toMatch(/<details[^>]* open/);
    expect(html).toContain("min-h-11");
  });
});
