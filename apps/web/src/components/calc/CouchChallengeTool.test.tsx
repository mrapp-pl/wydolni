import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { CouchChallengeTool } from "./CouchChallengeTool";

const SUFFIX = ` · ${t("app.name")}`;

describe("Wyzwanie 4 tygodnie", () => {
  it("metadane mieszczą się w limitach SEO", () => {
    expect(`${t("calc.couchChallenge.title")}${SUFFIX}`.length).toBeLessThanOrEqual(60);
    expect(t("calc.couchChallenge.description").length).toBeLessThanOrEqual(160);
  });

  it("po stronie serwera pokazuje komunikat ładowania (hash czytamy dopiero w przeglądarce)", () => {
    expect(renderToStaticMarkup(<CouchChallengeTool />)).toContain(t("calc.couchChallenge.loading"));
  });
});
