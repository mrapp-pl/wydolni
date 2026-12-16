// Own-food form: one place for the field ranges and the form → food mapping, shared by web and phone.
// All values are per 100 g unless noted; the user types Polish decimals ("21,5") or dots.

export const OWN_FOOD_RANGES = {
  kcal: { min: 0, max: 900 },
  protein: { min: 0, max: 100 },
  carbs: { min: 0, max: 100 },
  fat: { min: 0, max: 100 },
  serving: { min: 1, max: 2000 },
  piece: { min: 1, max: 2000 },
  gi: { min: 0, max: 110 },
} as const;

export type OwnFoodField = "name" | keyof typeof OWN_FOOD_RANGES;

export interface OwnFoodForm {
  name: string;
  brand?: string;
  kcal: string;
  protein?: string;
  carbs?: string;
  fat?: string;
  serving?: string;
  piece?: string;
  gi?: string;
}

export interface OwnFoodValues {
  name: string;
  brand: string | null;
  kcal_per_100g: number;
  protein_g_per_100g: number | null;
  carbs_g_per_100g: number | null;
  fat_g_per_100g: number | null;
  serving_g: number | null;
  piece_g: number | null;
  glycemic_index: number | null;
}

export type OwnFoodError = "required" | "number" | "range";
export type OwnFoodResult = { ok: true; values: OwnFoodValues } | { ok: false; errors: Partial<Record<OwnFoodField, OwnFoodError>> };

/** Empty → null (no error); not a plain non-negative number → "number"; outside the range → "range". */
function readField(text: string | undefined, min: number, max: number): { value: number | null; error: OwnFoodError | null } {
  const s = (text ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (s === "") return { value: null, error: null };
  if (!/^\d+(\.\d+)?$/.test(s)) return { value: null, error: "number" };
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max) return { value: null, error: "range" };
  return { value: n, error: null };
}

/** Validates the form and maps it to the values stored for an own food. Calories and the name are required. */
export function ownFoodFromForm(form: OwnFoodForm): OwnFoodResult {
  const errors: Partial<Record<OwnFoodField, OwnFoodError>> = {};
  const name = form.name.trim();
  if (!name) errors.name = "required";

  const read = (key: keyof typeof OWN_FOOD_RANGES, text: string | undefined) => {
    const r = readField(text, OWN_FOOD_RANGES[key].min, OWN_FOOD_RANGES[key].max);
    if (r.error) errors[key] = r.error;
    return r.value;
  };
  const kcal = read("kcal", form.kcal);
  if (kcal === null && !errors.kcal) errors.kcal = "required";
  const protein = read("protein", form.protein);
  const carbs = read("carbs", form.carbs);
  const fat = read("fat", form.fat);
  const serving = read("serving", form.serving);
  const piece = read("piece", form.piece);
  const gi = read("gi", form.gi);

  if (Object.keys(errors).length > 0 || kcal === null) return { ok: false, errors };
  return {
    ok: true,
    values: {
      name,
      brand: form.brand?.trim() || null,
      kcal_per_100g: kcal,
      protein_g_per_100g: protein,
      carbs_g_per_100g: carbs,
      fat_g_per_100g: fat,
      serving_g: serving,
      piece_g: piece,
      glycemic_index: gi === null ? null : Math.round(gi),
    },
  };
}

// ---------- product from a package label (#2163) ----------

/**
 * A scanned or typed barcode in one canonical form: digits only, valid GTIN check digit, UPC-A (12 digits) as EAN-13
 * with a leading zero, GTIN-14 with a leading zero as EAN-13. EAN-8 stays 8 digits. Anything else → null.
 */
/** UPC-E (8 digits: number system 0/1, six data digits, check digit) expanded to its 12-digit UPC-A form. */
export function expandUpcE(code: string): string | null {
  const m = /^([01])(\d)(\d)(\d)(\d)(\d)(\d)(\d)$/.exec(code);
  if (!m) return null;
  const [, ns, x1, x2, x3, x4, x5, x6, check] = m as unknown as string[];
  const body =
    x6 === "0" || x6 === "1" || x6 === "2" ? `${x1}${x2}${x6}0000${x3}${x4}${x5}`
      : x6 === "3" ? `${x1}${x2}${x3}00000${x4}${x5}`
        : x6 === "4" ? `${x1}${x2}${x3}${x4}00000${x5}`
          : `${x1}${x2}${x3}${x4}${x5}0000${x6}`;
  return `${ns}${body}${check}`;
}

const gtinValid = (code: string): boolean => {
  const body = code.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1]);
};

export function normalizeBarcode(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/\s|-/g, "");
  if (!/^\d+$/.test(digits)) return null;
  // 8 digits: EAN-8 when its check digit holds, otherwise a UPC-E code (scanners report both as 8 digits).
  if (digits.length === 8 && !gtinValid(digits)) {
    const upcA = expandUpcE(digits);
    return upcA && gtinValid(upcA) ? `0${upcA}` : null;
  }
  let code = digits;
  if (code.length === 12) code = `0${code}`;
  if (code.length === 14 && code.startsWith("0")) code = code.slice(1);
  if (code.length !== 8 && code.length !== 13 && code.length !== 14) return null;
  // GTIN check digit: from the right (without the check digit), weights 3,1,3,1…
  return gtinValid(code) ? code : null;
}

export type LabelBasis = "100g" | "portion";
export interface LabelForm extends OwnFoodForm {
  /** whether the label numbers are per 100 g or per portion */
  basis: LabelBasis;
  /** portion weight in grams (required with `basis: "portion"`) */
  portion?: string;
  barcode?: string;
}
export type LabelField = OwnFoodField | "portion" | "barcode";
export type LabelResult =
  | { ok: true; values: OwnFoodValues & { barcode: string | null } }
  | { ok: false; errors: Partial<Record<LabelField, OwnFoodError>> };

const toPer100 = (text: string | undefined, factor: number): string => {
  const s = (text ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (s === "" || !/^\d+(\.\d+)?$/.test(s)) return text ?? "";
  return String(Math.round(Number(s) * factor * 10) / 10);
};

/**
 * Own food from a package label: values per 100 g, or per portion with the portion weight (converted to 100 g, the
 * portion kept as `serving_g`). Same ranges as the own-food form, checked after the conversion; the barcode must be
 * a valid EAN/UPC when given. Empty optional fields stay empty (never zero).
 */
export function ownFoodFromLabel(form: LabelForm): LabelResult {
  const errors: Partial<Record<LabelField, OwnFoodError>> = {};
  let factor = 1;
  let portion: string | undefined = form.serving;
  if (form.basis === "portion") {
    const p = (form.portion ?? "").trim().replace(/\s/g, "").replace(",", ".");
    if (p === "") errors.portion = "required";
    else if (!/^\d+(\.\d+)?$/.test(p)) errors.portion = "number";
    else if (Number(p) < OWN_FOOD_RANGES.serving.min || Number(p) > OWN_FOOD_RANGES.serving.max) errors.portion = "range";
    else {
      factor = 100 / Number(p);
      portion = p;
    }
  }
  const barcodeText = (form.barcode ?? "").trim();
  const barcode = barcodeText === "" ? null : normalizeBarcode(barcodeText);
  if (barcodeText !== "" && barcode === null) errors.barcode = "number";
  const r = ownFoodFromForm({
    ...form,
    kcal: errors.portion ? form.kcal : toPer100(form.kcal, factor),
    protein: errors.portion ? form.protein : toPer100(form.protein, factor),
    carbs: errors.portion ? form.carbs : toPer100(form.carbs, factor),
    fat: errors.portion ? form.fat : toPer100(form.fat, factor),
    serving: portion,
  });
  if (!r.ok) Object.assign(errors, r.errors);
  if (Object.keys(errors).length > 0 || !r.ok) return { ok: false, errors };
  return { ok: true, values: { ...r.values, barcode } };
}
