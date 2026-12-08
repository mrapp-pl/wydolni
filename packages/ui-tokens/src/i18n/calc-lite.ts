// Tłumacz dla KLIENCKICH komponentów kalkulatorów (pola, wyniki, widgety osadzane). Czyta tylko małe wspólne
// poddrzewa tekstów (pl-calc-shared.ts), więc nie ciągnie całego słownika `pl` (~100 KB gzip) do paczki strony (#970).
// Klucze są sprawdzane typami względem pełnego słownika, więc literówka nie przejdzie `pnpm typecheck`.
import type { MessageKey } from "./index";
import { createScopedT, type ScopedMessages } from "./scoped-client";
import {
  plCalcCommon,
  plCalcDistances,
  plCalcExampleLabel,
  plCalcFeatured,
  plCalcPace,
  plCalcPaceBand,
  plCalcPredict,
  plEmbed,
  plFieldCommon,
  plFieldPassword,
  plPrintFooter,
} from "./pl-calc-shared";

const lite = {
  calc: {
    common: plCalcCommon,
    distances: plCalcDistances,
    hub: { exampleLabel: plCalcExampleLabel, featured: plCalcFeatured },
    calculators: { pace: plCalcPace, predict: plCalcPredict },
    paceBand: plCalcPaceBand,
  },
  embed: plEmbed,
  site: { printFooter: plPrintFooter },
  common: plFieldCommon,
  auth: { fields: plFieldPassword },
} as unknown as ScopedMessages;

const scoped = createScopedT(lite);

/** Jak globalne `t()`, ale tylko dla kluczy `calc.common|distances|hub.featured|calculators.pace|predict` i `embed.*`, `common.required|optional` i hasło w polach. */
export const tCalc: (key: MessageKey, params?: Record<string, string | number>) => string = scoped;
