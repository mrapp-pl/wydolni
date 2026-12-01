// Zmienne CSS dla web generowane z tokenów — jedyne źródło wartości to ./index.ts.
// apps/web wstrzykuje wynik w <head> (src/app/layout.tsx), a globals.css tylko mapuje nazwy na Tailwinda.

import { colors, fontSize, layout, lineHeight, radius, space, type Palette } from "./index";

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const declarations = (prefix: string, values: Record<string, number | string>, unit = "") =>
  Object.entries(values)
    .map(([name, value]) => `--${prefix}${kebab(name)}:${value}${typeof value === "number" ? unit : ""};`)
    .join("");

const palette = (p: Palette) => declarations("", p);

/** Arkusz ze zmiennymi: kolory jasne domyślnie, ciemne z systemu lub przez `data-theme="dark"`. */
export function cssVariables(): string {
  const shared =
    declarations("font-size-", fontSize, "px") +
    declarations("line-height-", lineHeight, "px") +
    declarations("rounded-", radius, "px") +
    declarations("space-", space, "px") +
    declarations("layout-", layout, "px");
  const light = `${palette(colors.light)}color-scheme:light;`;
  const dark = `${palette(colors.dark)}color-scheme:dark;`;
  return [
    `:root{${shared}${light}}`,
    `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}`,
    `:root[data-theme="dark"]{${dark}}`,
  ].join("\n");
}
