import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { ReluctanceCard } from "./ReluctanceCard";

describe("ReluctanceCard (#1277)", () => {
  it("initially shows only the button (no questions, nothing stored or sent)", () => {
    const html = renderToStaticMarkup(<ReluctanceCard />);
    expect(html).toContain(t("dashboard.reluctance.open"));
    expect(html).not.toContain(t("dashboard.reluctance.result"));
    expect(html).not.toContain("<input");
  });
});
