import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { afterChallengeOptions } from "@wydolni/core/after-challenge";
import { seriousViolations } from "@/test/axe";
import { AfterChallengeCards } from "./AfterChallengeCards";

describe("AfterChallengeCards", () => {
  it("przed ukończeniem wyzwania nic nie renderuje", () => {
    expect(renderToStaticMarkup(<AfterChallengeCards options={afterChallengeOptions({ doneCount: 5 })} />)).toBe("");
  });

  it("po ukończeniu: dwie karty, a trzecia (wybór startu) dopiero przy ≥ 12 treningach w dzienniku", () => {
    const two = renderToStaticMarkup(<AfterChallengeCards options={afterChallengeOptions({ doneCount: 12 })} />);
    expect(two.match(/<li/g)).toHaveLength(2);
    expect(two).toContain('href="/plany/od-zera-do-5-km"');
    expect(two).toContain('href="/plan-na-cel');
    expect(two).not.toContain('href="/starty"');
    const three = renderToStaticMarkup(<AfterChallengeCards options={afterChallengeOptions({ doneCount: 12, workoutsLogged: 12 })} />);
    expect(three.match(/<li/g)).toHaveLength(3);
    expect(three).toContain('href="/starty"');
  });

  it("link w karcie ma co najmniej 44 px wysokości (min-h-11)", () => {
    const html = renderToStaticMarkup(<AfterChallengeCards options={afterChallengeOptions({ doneCount: 12 })} />);
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toContain("min-h-11");
  });

  it("karty nie mają naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(<AfterChallengeCards options={afterChallengeOptions({ doneCount: 12, workoutsLogged: 20 })} />)).toEqual([]);
  });
});
