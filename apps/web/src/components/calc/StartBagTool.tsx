"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  START_CHECKLIST_CONDITIONS,
  START_CHECKLIST_PHASES,
  startChecklist,
  type StartConditions,
} from "@wydolni/core/start-checklist";
import { START_CARD_DISTANCES, START_CARD_DISTANCE_KM, parseStartCardState, type StartCardDistance } from "@wydolni/core/start-card-url";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { SelectField, fieldClass } from "./fields";
import { SectionTitle } from "@/components/ui/SectionTitle";

const STORAGE_KEY = "wydolni.startBag.v1";
const CUSTOM_SLOTS = 3;
const MAX_CUSTOM_LEN = 80;

interface Saved {
  checked: string[];
  custom: string[];
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

const EMPTY: Saved = { checked: [], custom: [] };
const CHANGE_EVENT = "wydolni:start-bag";

function parse(raw: string | null): Saved {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    const o = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
    return { checked: strings(o.checked), custom: strings(o.custom).slice(0, CUSTOM_SLOTS).map((x) => x.slice(0, MAX_CUSTOM_LEN)) };
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void): () => void {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
}

function save(s: Saved): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // brak pamięci przeglądarki: lista działa dalej, tylko bez zapamiętania
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** „Torba startowa”: lista kontrolna logistyki startu; odhaczenia i własne pozycje tylko w localStorage. */
export function StartBagTool({ initialDistance = "hm" }: { initialDistance?: StartCardDistance } = {}) {
  const [distance, setDistance] = useState<StartCardDistance>(initialDistance);
  const [conditions, setConditions] = useState<StartConditions>("normal");
  // Pamięć przeglądarki znamy tylko po stronie klienta: serwer widzi pustą listę.
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const saved = parse(raw);
  const update = (next: Saved) => { save(next); };

  const items = startChecklist(START_CARD_DISTANCE_KM[distance], conditions);
  const done = items.filter((i) => saved.checked.includes(i.id)).length;
  const toggle = (id: string) =>
    update({ ...saved, checked: saved.checked.includes(id) ? saved.checked.filter((x) => x !== id) : [...saved.checked, id] });

  return (
    <div className="print-area flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2 print:hidden">
        <SelectField
          label={t("calc.startBag.distance")}
          value={distance}
          options={START_CARD_DISTANCES.map((d) => ({ value: d, label: t(`calc.distances.${d}`) }))}
          onChange={setDistance}
        />
        <SelectField
          label={t("calc.startBag.conditions")}
          value={conditions}
          options={START_CHECKLIST_CONDITIONS.map((c) => ({ value: c, label: t(`calc.startBag.cond.${c}`) }))}
          onChange={setConditions}
        />
      </div>

      <p className="hidden text-lg font-bold print:block">
        {t("calc.startBag.printTitle")}: {t(`calc.distances.${distance}`)}
      </p>
      <p role="status" className="text-md text-muted print:hidden">
        {t("calc.startBag.progress", { done, total: items.length })}
      </p>

      {START_CHECKLIST_PHASES.map((phase) => (
        <section key={phase} aria-label={t(`calc.startBag.phase.${phase}`)} className="flex flex-col gap-1">
          <SectionTitle size="lg">{t(`calc.startBag.phase.${phase}`)}</SectionTitle>
          <ul className="flex flex-col">
            {items
              .filter((i) => i.phase === phase)
              .map((i) => (
                <li key={i.id} className="border-b border-line last:border-0">
                  <label className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-3 py-2 text-md text-ink">
                    <input
                      type="checkbox"
                      checked={saved.checked.includes(i.id)}
                      onChange={() => { toggle(i.id); }}
                      className="mt-0.5 size-5 shrink-0"
                    />
                    <span>{t(`calc.startBag.items.${i.id}`)}</span>
                  </label>
                </li>
              ))}
          </ul>
        </section>
      ))}

      <section aria-label={t("calc.startBag.custom")} className="flex flex-col gap-2">
        <SectionTitle size="lg">{t("calc.startBag.custom")}</SectionTitle>
        {Array.from({ length: CUSTOM_SLOTS }, (_, n) => (
          <input
            key={n}
            type="text"
            maxLength={MAX_CUSTOM_LEN}
            value={saved.custom[n] ?? ""}
            aria-label={t("calc.startBag.customLabel", { n: n + 1 })}
            placeholder={t("calc.startBag.customHint")}
            onChange={(e) => {
              const custom = Array.from({ length: CUSTOM_SLOTS }, (_, k) => (k === n ? e.target.value : saved.custom[k] ?? ""));
              update({ ...saved, custom });
            }}
            className={`${fieldClass} print:border-0 print:border-b`}
          />
        ))}
      </section>

      <p className="text-sm text-muted">{t("calc.startBag.disclaimer")}</p>
      <PrintFooter path="/narzedzia/torba-startowa" />

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button type="button" onClick={() => window.print()}>{t("calc.startBag.print")}</Button>
        <Button type="button" variant="secondary" onClick={() => { update({ checked: [], custom: saved.custom }); }}>
          {t("calc.startBag.reset")}
        </Button>
      </div>
    </div>
  );
}

/** Torba startowa z dystansem z adresu (`?d=5k|10k|hm|marathon`, np. ze strony startu). Zły parametr → półmaraton. */
export function StartBagFromUrl() {
  const params = useSearchParams();
  return <StartBagTool initialDistance={parseStartCardState(params).distance} />;
}
