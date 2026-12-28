import type { StrengthExercise } from "@wydolni/core/strength-catalog";
import { searchForm } from "@wydolni/core/search-text";
import { t } from "@wydolni/ui-tokens/i18n";

/** Body part of an exercise; null for mobility work, where the catalogue names no muscle. */
export function muscleLabel(e: Pick<StrengthExercise, "muscle">): string | null {
  return e.muscle === "mobility" ? null : t(`strength.browse.muscles.${e.muscle}`);
}

/** "Hantle, Kettlebell (też bez sprzętu)"; only "Bez sprzętu" when nothing is needed. */
export function equipmentLabel(e: Pick<StrengthExercise, "equipment">): string {
  const needed = e.equipment.filter((x) => x !== "bodyweight");
  if (needed.length === 0) return t("strength.browse.equipments.bodyweight");
  const list = needed.map((x) => t(`strength.browse.equipments.${x}`)).join(", ");
  return needed.length < e.equipment.length ? t("strength.browse.noEquipmentToo", { list }) : list;
}

/** Aliases worth showing: without repeats of the two names above them ("plank" next to "Plank"). */
export function otherNames(e: Pick<StrengthExercise, "namePl" | "nameEn" | "aliases">): string[] {
  const seen = new Set([e.namePl, e.nameEn].map(searchForm));
  return e.aliases.filter((alias) => {
    const form = searchForm(alias);
    if (seen.has(form)) return false;
    seen.add(form);
    return true;
  });
}
