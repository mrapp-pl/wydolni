import { useId, type ComponentProps } from "react";
import { CATALOG, UNIT_CATEGORIES, type UnitCategory } from "@wydolni/core/catalog";
import { shoeChoices, shoeName, type Shoe } from "@wydolni/data/shoes";
import { t } from "@wydolni/ui-tokens/i18n";
import { controlClass } from "@/components/ui/control";
import { Select } from "@/components/ui/Select";

// Pola dziennika: lista wyboru to wspólny `ui/Select`, pole wieloliniowe dzieli wygląd z `ui/Field` (`controlClass`).

export const SelectField = Select;

type TextAreaFieldProps = ComponentProps<"textarea"> & { label: string };

export function TextAreaField({ label, className, ...props }: TextAreaFieldProps) {
  const id = useId();
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea id={id} rows={3} className={controlClass({ className: "w-full py-2" })} {...props} />
    </div>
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
