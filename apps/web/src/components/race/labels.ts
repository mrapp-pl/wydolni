import type { FuelProduct } from "@wydolni/core/fueling";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

/** Nazwa produktu: własna od biegacza albo z tłumaczeń dla produktów domyślnych. */
export function productName(product: FuelProduct | undefined): string {
  if (!product) return "—";
  if (product.name) return product.name;
  return t(`races.fuel.defaults.${product.id}` as MessageKey);
}

/** "9:00" → "09:00"; null dla niepoprawnej godziny. */
export function normalizeTime(text: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** "5, 10,15" → [5, 10, 15]; null dla niepoprawnego wpisu, [] dla pustego. */
export function parseKmList(text: string): number[] | null {
  const v = text.trim();
  if (v === "") return [];
  const parts = v.split(/[;\s]+|,\s+|,(?=\d)/).filter(Boolean);
  const out: number[] = [];
  for (const p of parts) {
    const n = Number(p.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0 || n > 200) return null;
    out.push(n);
  }
  return [...new Set(out)].sort((a, b) => a - b);
}
