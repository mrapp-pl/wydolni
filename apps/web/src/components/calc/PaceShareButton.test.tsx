import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS, raceTargetPlan } from "@wydolni/core/race-targets";
import { paceTargetShareIntro, shareMessage } from "@wydolni/core/share-message";
import { PaceShareButton } from "./PaceShareButton";

const labels = { button: "Udostępnij to tempo", hint: "Podpowiedź", copied: "Skopiowano", failed: "Błąd" };

describe("PaceShareButton (#35)", () => {
  it("renderuje przycisk i podpowiedź, bez pustego regionu status", () => {
    const html = renderToStaticMarkup(<PaceShareButton intro="Półmaraton w 1:50 = 5:13/km" url="https://www.wydolni.pl/tempo/polmaraton-1-50" labels={labels} />);
    expect(html).toContain("Udostępnij to tempo");
    expect(html).toContain("Podpowiedź");
    expect(html).not.toContain('role="status"');
  });

  it("wiadomość dla każdego celu ma tempo z core i link do własnej strony, bez danych osobowych", () => {
    for (const r of RACE_TARGETS) {
      const plan = raceTargetPlan(r);
      const text = shareMessage(paceTargetShareIntro(`Cel ${r.slug}`, plan.averagePace), `https://www.wydolni.pl/tempo/${r.slug}`).text;
      expect(text).toContain(`${plan.averagePace}/km`);
      expect(text).toMatch(/https:\/\/www\.wydolni\.pl\/tempo\/[a-z0-9-]+$/);
      expect(text).not.toMatch(/:60\b/);
    }
  });
});
