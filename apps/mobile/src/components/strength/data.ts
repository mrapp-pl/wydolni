import { createStrengthRepo } from "@wydolni/data/strength";
import { store } from "@/lib/data";

/** Repozytorium treningu siłowego na telefonie (tryb lokalny do czasu migracji #2006). */
export const strengthRepo = createStrengthRepo(store);
