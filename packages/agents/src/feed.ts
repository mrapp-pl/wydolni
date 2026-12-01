// RSS 2.0 i Atom → lista pozycji (tytuł, link, data). Opis i treść służą wyłącznie do odcisku w pamięci.

import { XMLParser } from "fast-xml-parser";
import { warsawDate } from "./date";
import { decodeEntities, htmlToText } from "./html";

export type FeedItem = {
  title: string;
  url: string;
  /** Data publikacji `YYYY-MM-DD` (Europe/Warsaw); null, gdy kanał jej nie podaje. */
  published: string | null;
  /** Tekst opisu/treści z kanału — tylko do odcisku n-gramów, NIE do zapisu. */
  text: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  textNodeName: "#text",
  processEntities: false,
  trimValues: true,
});

const asArray = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

function text(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object" && "#text" in (value as Record<string, unknown>)) {
    return String((value as Record<string, unknown>)["#text"] ?? "");
  }
  return "";
}

const clean = (value: unknown) => decodeEntities(text(value).replace(/^<!\[CDATA\[|\]\]>$/g, "")).trim();

function toDate(value: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : warsawDate(parsed);
}

type Node = Record<string, unknown>;

export function parseFeed(xml: string): FeedItem[] {
  const doc = parser.parse(xml) as Node;
  const rss = doc.rss as Node | undefined;
  if (rss) {
    const channel = rss.channel as Node | undefined;
    return asArray(channel?.item as Node | Node[] | undefined).map((item) => ({
      title: clean(item.title),
      url: clean(item.link),
      published: toDate(clean(item.pubDate) || clean(item["dc:date"])),
      text: htmlToText(`${clean(item.description)} ${clean(item["content:encoded"])}`),
    }));
  }
  const feed = doc.feed as Node | undefined;
  if (feed) {
    return asArray(feed.entry as Node | Node[] | undefined).map((entry) => {
      const links = asArray(entry.link as Node | Node[] | undefined);
      const link = links.find((l) => !l["@rel"] || l["@rel"] === "alternate") ?? links[0];
      return {
        title: clean(entry.title),
        url: String(link?.["@href"] ?? ""),
        published: toDate(clean(entry.published) || clean(entry.updated)),
        text: htmlToText(`${clean(entry.summary)} ${clean(entry.content)}`),
      };
    });
  }
  return [];
}
