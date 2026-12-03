// Zestaw dla grupy (#270): narzędzia z linkami z przykładowymi danymi. Adresy składają helpery core; nic się nie zapisuje.
import { DEFAULT_GROUP_STATE, serializeGroupState } from "@wydolni/core/group-session-url";
import { DEFAULT_OUTLINE_STATE, serializeOutlineState } from "@wydolni/core/outline-url";
import { encodeCalcState } from "@wydolni/core/calc-state";
import { calcPath } from "@/components/calc/registry";

export const KIT_TOOLS = [
  { id: "group", href: `/narzedzia/trening-grupowy${serializeGroupState(DEFAULT_GROUP_STATE)}` },
  { id: "outline", href: `/narzedzia/konspekt-zajec${serializeOutlineState(DEFAULT_OUTLINE_STATE)}` },
  { id: "pace", href: `${calcPath("pace")}?${encodeCalcState("pace", { distance: "hm", solveFor: "pace", time: "1:45:00" })}` },
  { id: "band", href: "/narzedzia/tabliczka-tempa" },
  { id: "card", href: "/narzedzia/karta-startu" },
] as const;
