import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { SelectField, TextAreaField } from "@/components/journal/controls";
import { Segmented as NutritionSegmented, Notice as NutritionNotice } from "@/components/nutrition/ui";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Checkbox, Loading, Notice, Segmented, Select, Stat } from "@/components/plan/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { seriousViolations } from "./axe";

// Wspólne prymitywy formularzy i powiadomień (plan, dziennik, żywienie) — uzupełnienie a11y.test.tsx.
const OPTIONS = [
  { value: "a", label: "Pierwsza" },
  { value: "b", label: "Druga" },
];

const CASES: [string, ReactElement][] = [
  ["journal SelectField", <SelectField key="1" label="Typ treningu"><option value="e">Easy</option></SelectField>],
  ["journal TextAreaField", <TextAreaField key="2" label="Notatka" />],
  ["plan Select (podpowiedź i błąd)", <Select key="3" label="Dystans" hint="Wybierz" error="Wymagane"><option value="5">5 km</option></Select>],
  ["plan Segmented (radiogroup)", <Segmented key="4" label="Jednostka" options={OPTIONS} value="a" onChange={() => undefined} />],
  ["plan Checkbox", <Checkbox key="5" label="Akceptuję" />],
  ["plan Notice, Stat, Loading", <div key="6"><Notice tone="ok">Zapisano</Notice><Stat label="Tempo" value="5:00" /><Loading text="Ładowanie" /></div>],
  ["nutrition Segmented", <NutritionSegmented key="7" label="Posiłek" options={OPTIONS} value="a" onChange={() => undefined} />],
  ["nutrition ProgressBar i Notice", <div key="8"><ProgressBar fraction={0.4} label="Białko" /><NutritionNotice>Info</NutritionNotice></div>],
  ["ConfirmDialog (zamknięty)", <ConfirmDialog key="9" open={false} message="Na pewno usunąć?" onConfirm={() => undefined} onCancel={() => undefined} />],
  ["ScrollRegion z tabelą", <ScrollRegion key="10" label="Tabela temp"><table><caption>Tempo</caption><tbody><tr><td>5 km</td></tr></tbody></table></ScrollRegion>],
];

describe("dostępność prymitywów UI (axe-core): 0 naruszeń serious/critical", () => {
  it.each(CASES)("%s", async (_name, element) => {
    expect(await seriousViolations(element)).toEqual([]);
  });
});
