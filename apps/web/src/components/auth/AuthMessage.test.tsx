import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthMessage } from "./AuthCard";

describe("AuthMessage", () => {
  it("regiony alert i status są w DOM także bez komunikatu", () => {
    const html = renderToStaticMarkup(<AuthMessage message={null} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('role="status"');
  });

  it("błąd trafia do regionu alert, bez zagnieżdżonego role=status", () => {
    const html = renderToStaticMarkup(<AuthMessage message={{ tone: "warn", text: "Zły e-mail lub hasło" }} />);
    const alert = html.slice(html.indexOf('role="alert"'));
    expect(alert).toContain("Zły e-mail lub hasło");
    expect(html.slice(0, html.indexOf('role="alert"'))).not.toContain("Zły e-mail");
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it("sukces trafia do regionu status", () => {
    const html = renderToStaticMarkup(<AuthMessage message={{ tone: "ok", text: "Wysłano link" }} />);
    expect(html.slice(0, html.indexOf('role="alert"'))).toContain("Wysłano link");
  });
});
