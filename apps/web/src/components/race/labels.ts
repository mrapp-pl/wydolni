import type { FuelProduct } from "@wydolni/core/fueling";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

/** Nazwa produktu: własna od biegacza albo z tłumaczeń dla produktów domyślnych. */
export function productName(product: FuelProduct | undefined): string {
  if (!product) return "—";
  if (product.name) return product.name;
  return t(`races.fuel.defaults.${product.id}` as MessageKey);
}

/**
 * "5, 10, 15" → [5, 10, 15]; "7,5" → [7.5] (a single comma between digits is a Polish decimal separator, a list
 * needs a space after the comma, as in the hint). "5,10,15" (several commas, no spaces) is still read as a list.
 * null for invalid input, [] for empty.
 */
export function parseKmList(text: string): number[] | null {
  const v = text.trim();
  if (v === "") return [];
  const parts = v
    .split(/[;\s]+|,\s+/)
    .flatMap((p) => ((p.match(/,/g) ?? []).length > 1 ? p.split(",") : [p]))
    .filter(Boolean);
  const out: number[] = [];
  for (const p of parts) {
    const n = Number(p.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0 || n > 200) return null;
    out.push(n);
  }
  return [...new Set(out)].sort((a, b) => a - b);
}
