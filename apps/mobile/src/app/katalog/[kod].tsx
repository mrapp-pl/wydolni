import { Redirect, useLocalSearchParams } from "expo-router";
import { getUnit } from "@wydolni/core/catalog";
import { UnitScreen } from "@/components/catalog/UnitScreen";

/** Jednostka katalogu (poza zakładkami — z karty dnia planu „wstecz” wraca do planu). */
export default function CatalogUnitRoute() {
  const { kod } = useLocalSearchParams<{ kod: string }>();
  const unit = typeof kod === "string" ? getUnit(kod.toUpperCase()) : undefined;
  if (!unit) return <Redirect href="/wiecej/katalog" />;
  return <UnitScreen unit={unit} />;
}
