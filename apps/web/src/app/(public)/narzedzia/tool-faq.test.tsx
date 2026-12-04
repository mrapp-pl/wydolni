import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import IntervalTimes from "./czasy-odcinkow/page";
import PaceGroups from "./grupy-tempa/page";
import StartCard from "./karta-startu/page";
import Outline from "./konspekt-zajec/page";
import Daylight from "./swiatlo-dnia/page";
import StartBag from "./torba-startowa/page";
import GroupSession from "./trening-grupowy/page";
import RunWalk from "./marszobieg/page";
import Metronome from "./metronom-biegowy/page";
import IntervalTimer from "./stoper-interwalow/page";
import PaceBand from "./tabliczka-tempa/page";

const PAGES = [
  ["/narzedzia/tabliczka-tempa", PaceBand],
  ["/narzedzia/marszobieg", RunWalk],
  ["/narzedzia/metronom-biegowy", Metronome],
  ["/narzedzia/stoper-interwalow", IntervalTimer],
  ["/narzedzia/czasy-odcinkow", IntervalTimes],
  ["/narzedzia/grupy-tempa", PaceGroups],
  ["/narzedzia/karta-startu", StartCard],
  ["/narzedzia/torba-startowa", StartBag],
  ["/narzedzia/swiatlo-dnia", Daylight],
  ["/narzedzia/konspekt-zajec", Outline],
  ["/narzedzia/trening-grupowy", GroupSession],
] as const;

describe("FAQ on tool pages", () => {
  for (const [path, Page] of PAGES) {
    it(`${path}: visible FAQ matches FAQPage JSON-LD (3 questions)`, () => {
      const html = renderToStaticMarkup(<Page />);
      const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
      const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string; mainEntity?: { name: string; acceptedAnswer: { text: string } }[] }[];
      const faq = graph.find((n) => n["@type"] === "FAQPage");
      expect(faq?.mainEntity).toHaveLength(3);
      const visible = html.replace(/<script[\s\S]*?<\/script>/g, "");
      const unescape = (v: string) => v.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      const text = unescape(visible);
      for (const q of faq!.mainEntity!) {
        expect(text).toContain(q.name);
        expect(text).toContain(q.acceptedAnswer.text);
      }
      expect(text).not.toMatch(/calc\.toolFaq|undefined/);
      expect(html.match(/"@type":"FAQPage"/g)).toHaveLength(1);
      expect(faq!.mainEntity!.every((q) => q.acceptedAnswer.text.length > 20 && !q.acceptedAnswer.text.includes("  "))).toBe(true);
      expect(sitemap().map((e) => new URL(e.url).pathname)).toContain(path);
    });
  }
});
