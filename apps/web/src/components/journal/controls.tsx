import { useId, type ComponentProps, type ReactNode } from "react";
import { CATALOG, UNIT_CATEGORIES, type UnitCategory } from "@wydolni/core/catalog";
import { shoeChoices, shoeName, type Shoe } from "@wydolni/data/shoes";
import { t } from "@wydolni/ui-tokens/i18n";

// Pola dziennika w stylu ui/Field (select i pole wieloliniowe nie ma we wspólnych komponentach).

const control =
  "min-h-10 pointer-coarse:min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0";

type SelectFieldProps = ComponentProps<"select"> & { label: string; children: ReactNode };

export function SelectField({ label, className, children, ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select id={id} className={control} {...props}>
        {children}
      </select>
    </div>
  );
}

type TextAreaFieldProps = ComponentProps<"textarea"> & { label: string };

export function TextAreaField({ label, className, ...props }: TextAreaFieldProps) {
  const id = useId();
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea id={id} rows={3} className={`${control} py-2`} {...props} />
    </div>
  );
}

type DangerButtonProps = ComponentProps<"button"> & { solid?: boolean };

/** Przycisk akcji nieodwracalnej (usuwanie) — wspólny Button nie ma wariantu „niebezpieczny”. */
export function DangerButton({ solid, className, type = "button", ...props }: DangerButtonProps) {
  return (
    <button
      type={type}
      className={[
        "inline-flex min-h-10 pointer-coarse:min-h-11 w-fit items-center justify-center gap-2 rounded-control px-4 text-md font-semibold whitespace-nowrap transition-colors",
        solid ? "bg-bad text-on-accent hover:bg-[color-mix(in_srgb,var(--bad),black_12%)]" : "text-bad hover:bg-bad-soft",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}

const CATEGORY_ORDER: UnitCategory[] = ["E", "D", "P", "V", "S", "K", "G"];

/** Opcje jednostek z katalogu, pogrupowane kategoriami (kod — nazwa). */
export function CatalogUnitOptions() {
  return (
    <>
      <option value="">{t("journal.detail.unitNone")}</option>
      {CATEGORY_ORDER.map((category) => (
        <optgroup key={category} label={`${category} — ${UNIT_CATEGORIES[category].name}`}>
          {CATALOG.filter((u) => u.category === category).map((u) => (
            <option key={u.code} value={u.code}>
              {u.code} — {u.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

type ShoeSelectProps = Omit<ComponentProps<"select">, "value" | "onChange"> & {
  shoes: readonly Shoe[];
  value: string | null;
  onChange: (id: string | null) => void;
  hint?: boolean;
};

/** Wybór pary butów (aktywne + ewentualnie już przypisana wycofana). Bez par do wyboru pole się nie pokazuje. */
export function ShoeSelect({ shoes, value, onChange, hint, className, ...props }: ShoeSelectProps) {
  const choices = shoeChoices(shoes, value);
  if (!choices.length) return null;
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <SelectField
        label={t("journal.shoe.label")}
        value={value ?? ""}
        onChange={(event) => onChange(event.currentTarget.value || null)}
        data-testid="journal-shoe"
        {...props}
      >
        <option value="">{t("journal.shoe.none")}</option>
        {choices.map((s) => (
          <option key={s.id} value={s.id}>
            {s.status === "active" ? shoeName(s) : t("journal.shoe.retired", { name: shoeName(s) })}
          </option>
        ))}
      </SelectField>
      {hint ? <p className="text-sm text-muted">{t("journal.shoe.hint")}</p> : null}
    </div>
  );
}
