import type { ReadyNote } from "@wydolni/core/strength-ready-plans";
import { loadReadyPlans, type ReadyPlansData } from "@wydolni/data/strength-ready-save";
import { t } from "@wydolni/ui-tokens/i18n";
import { toAdaptDay } from "@/components/plan/adapt";
import { repos } from "@/components/plan/data";
import { strengthRepo } from "./data";

export const loadReadyPlansData = (today: string): Promise<ReadyPlansData> =>
  loadReadyPlans(
    {
      strength: strengthRepo(),
      runs: async (from, to) => (await repos().plan.listRange(from, to)).map(toAdaptDay),
      races: (from) => repos().races.upcoming(from),
    },
    today,
  );

export const noteText = (notes: readonly ReadyNote[]) => notes.map((n) => t(`strength.ready.notes.${n}`)).join(" ");
