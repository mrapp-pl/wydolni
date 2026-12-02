import type { ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ScrollRegion } from "../ui/ScrollRegion";

// Odpowiedź asystenta jako elementy React — bez wstawiania HTML. Model może dostać w danych tekst napisany
// przez kogoś innego (wklejone notatki, zrzut ekranu), więc jego odpowiedź traktujemy jak tekst niezaufany:
// obsługujemy tylko nagłówki, listy, tabele, pogrubienie i kod, a wszystko inne zostaje zwykłym tekstem.

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      match[1] !== undefined ? (
        <strong key={match.index} className="font-semibold">
          {match[1]}
        </strong>
      ) : (
        <code key={match.index} className="rounded-sm bg-lane px-1 font-numeric text-sm">
          {match[2]}
        </code>
      ),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

type Block =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; lines: string[] }
  | { kind: "list"; ordered: boolean; start: number; items: string[] }
  | { kind: "table"; rows: string[][] };

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

const isDivider = (line: string) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line.trim());

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const last = blocks.at(-1);
    if (!line.trim()) {
      blocks.push({ kind: "paragraph", lines: [] });
      continue;
    }
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ kind: "heading", text: heading[1] ?? "" });
      continue;
    }
    const item = /^\s*(?:([-*•])|(\d{1,2})[.)])\s+(.*)$/.exec(line);
    if (item) {
      const ordered = item[2] !== undefined;
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(item[3] ?? "");
      else blocks.push({ kind: "list", ordered, start: ordered ? Number(item[2]) : 1, items: [item[3] ?? ""] });
      continue;
    }
    if (line.trim().startsWith("|") && line.includes("|", line.indexOf("|") + 1)) {
      if (isDivider(line)) continue;
      if (last?.kind === "table") last.rows.push(cells(line));
      else blocks.push({ kind: "table", rows: [cells(line)] });
      continue;
    }
    if (last?.kind === "paragraph") last.lines.push(line);
    else blocks.push({ kind: "paragraph", lines: [line] });
  }
  return blocks.filter((block) => block.kind !== "paragraph" || block.lines.length > 0);
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2 text-md text-ink">
      {parse(text).map((block, index) => {
        switch (block.kind) {
          case "heading":
            return (
              <p key={index} className="pt-1 font-semibold">
                {inline(block.text)}
              </p>
            );
          case "list": {
            const items = block.items.map((item, i) => <li key={i}>{inline(item)}</li>);
            // Lista numerowana przerwana pustą linią zaczyna od swojego numeru, nie od 1.
            return block.ordered ? (
              <ol key={index} start={block.start} className="flex list-decimal flex-col gap-1 pl-5">
                {items}
              </ol>
            ) : (
              <ul key={index} className="flex list-disc flex-col gap-1 pl-5">
                {items}
              </ul>
            );
          }
          case "table": {
            const [head, ...body] = block.rows;
            return (
              <ScrollRegion key={index} label={t("assistant.chat.tableLabel")}>
                <table className="w-full border-collapse text-sm">
                  <caption className="sr-only">{t("assistant.chat.tableLabel")}</caption>
                  <thead>
                    <tr>
                      {(head ?? []).map((cell, i) => (
                        <th key={i} scope="col" className="border-b border-line px-2 py-1 text-left font-semibold whitespace-nowrap">
                          {inline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {body.map((row, r) => (
                      <tr key={r} className="even:bg-zebra">
                        {row.map((cell, i) => (
                          <td key={i} className="border-b border-line px-2 py-1 font-numeric">
                            {inline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollRegion>
            );
          }
          default:
            return (
              <p key={index} className="whitespace-pre-wrap">
                {inline(block.lines.join("\n"))}
              </p>
            );
        }
      })}
    </div>
  );
}
