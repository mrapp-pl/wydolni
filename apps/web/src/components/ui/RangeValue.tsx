import { rangeParts } from "@wydolni/core/progress";
import { BigNumber, type BigNumberSize } from "./BigNumber";

/** "Typed" = entered by the user or measured (a bare number is fine); "estimate" = a guess shown as a range with a source. */
export interface RangeValueProps {
  low: number;
  high: number;
  unit: string;
  /** Where the estimate comes from, e.g. "ze zdjęcia" — always shown with an estimate (decision 71). */
  source: string;
  /** Confidence in words, e.g. "pewność: średnia". */
  confidence?: string;
  size?: BigNumberSize;
  /** `≈` prefix text, e.g. "≈". */
  approx?: string;
}

/**
 * An estimated number: "≈ 420–560 kcal" with its source and confidence under it (UX decision 71 —
 * estimates show a range or "≈" and the source; a single bare number is only for typed or measured values).
 */
export function RangeValue({ low, high, unit, source, confidence, size = "card", approx = "≈" }: RangeValueProps) {
  const parts = rangeParts(low, high);
  const value = parts.single ? parts.text[0] : `${parts.text[0]}–${parts.text[1]}`;
  return (
    <span className="flex flex-col gap-1">
      <BigNumber value={`${approx} ${value}`} unit={unit} size={size} />
      <span className="text-xs text-muted">
        {source}
        {confidence ? ` · ${confidence}` : ""}
      </span>
    </span>
  );
}
