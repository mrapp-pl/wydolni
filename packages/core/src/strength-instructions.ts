// How to do an exercise, in our own words (#2446). Every text is a draft until a coach or the owner has read it:
// only `checked: true` entries are ever returned to a screen. To approve one, correct it here, set `checked: true`
// and refresh the review list: `pnpm --filter @wydolni/core exec vitest run strength-instructions -u`.
// Not re-exported from the package index: import from "@wydolni/core/strength-instructions".
import { exerciseByKey } from "./strength-catalog";

export interface ExerciseInstructions {
  start: string;
  move: string;
  mistakes: readonly [string, string];
}

export type InstructionDraft = ExerciseInstructions & { checked: boolean };

const DRAFTS: Readonly<Record<string, InstructionDraft>> = {
  "back-squat": {
    checked: false,
    start: "Sztanga leży na górze pleców, nie na karku. Stopy na szerokość bioder lub barków, palce lekko na zewnątrz.",
    move: "Weź wdech, napnij brzuch i usiądź między biodra, aż uda będą co najmniej równolegle, jeśli plecy zostają stabilne. Wstań, pchając podłogę całymi stopami.",
    mistakes: ["Kolana zapadają się do środka.", "Pięty odrywają się od podłogi."],
  },
  "bird-dog": {
    checked: false,
    start: "Klęk podparty: dłonie pod barkami, kolana pod biodrami, plecy płasko.",
    move: "Powoli wyprostuj rękę i przeciwną nogę do linii tułowia, zatrzymaj na chwilę i wróć. Zmień stronę.",
    mistakes: ["Biodra przechylają się na bok.", "Noga idzie zbyt wysoko i wygina lędźwie."],
  },
  "bodyweight-squat": {
    checked: false,
    start: "Stań na szerokość bioder lub barków, palce lekko na zewnątrz, ręce przed sobą dla równowagi.",
    move: "Cofnij biodra i ugnij kolana, schodząc tak nisko, jak pozwalają całe stopy na podłodze i proste plecy. Wstań do pełnego wyprostu.",
    mistakes: ["Kolana zapadają się do środka.", "Pięty odrywają się od podłogi."],
  },
  "box-jump": {
    checked: false,
    start: "Stań krok przed stabilną, niską skrzynią, stopy na szerokość bioder.",
    move: "Ugnij kolana, zamachnij rękami i wskocz. Wyląduj cicho na całych stopach, wyprostuj się i zejdź krokiem.",
    mistakes: ["Skrzynia jest tak wysoka, że lądujesz w głębokim przysiadzie.", "Zeskakiwanie ze skrzyni zamiast zejścia."],
  },
  "clamshell": {
    checked: false,
    start: "Połóż się na boku, biodra i kolana ugięte, stopy razem. Głowę oprzyj na ramieniu.",
    move: "Trzymając stopy złączone, unieś górne kolano jak otwierającą się muszlę. Opuść powoli.",
    mistakes: ["Miednica odchyla się do tyłu razem z kolanem.", "Ruch jest szybki i z rozpędu."],
  },
  "dead-bug": {
    checked: false,
    start: "Leżąc na plecach, ręce nad barkami, biodra i kolana ugięte pod kątem prostym, lędźwie dociśnięte.",
    move: "Z wydechem opuść przeciwną rękę i nogę tuż nad podłogę. Wróć i zmień stronę.",
    mistakes: ["Lędźwie odrywają się od podłogi.", "Wstrzymujesz oddech i spieszysz się."],
  },
  "glute-bridge": {
    checked: false,
    start: "Leżąc na plecach, kolana ugięte, stopy na podłodze blisko pośladków.",
    move: "Napnij brzuch i pośladki, unieś biodra do linii kolan i barków. Zatrzymaj i opuść.",
    mistakes: ["Wyginasz lędźwie, żeby unieść biodra wyżej.", "Pracują głównie tyły ud, bo stopy są za daleko."],
  },
  "goblet-squat": {
    checked: false,
    start: "Trzymaj hantel lub kettlebell oburącz przy mostku, łokcie w dół. Stopy na szerokość barków.",
    move: "Zejdź w przysiad między kolana, tułów wysoko. Wstań, pchając całymi stopami.",
    mistakes: ["Ciężar odsuwa się od klatki i ciągnie tułów w przód.", "Kolana zapadają się do środka."],
  },
  "hip-thrust": {
    checked: false,
    start: "Górę pleców oprzyj o stabilną ławkę, sztanga z podkładką na biodrach, stopy na podłodze.",
    move: "Unieś biodra, aż tułów i uda będą w jednej linii, golenie pionowo. Opuść z kontrolą.",
    mistakes: ["Przeprost w lędźwiach na górze.", "Stopy zbyt blisko lub za daleko, przez co pośladki nie pracują."],
  },
  "lateral-lunge": {
    checked: false,
    start: "Stań prosto, stopy na szerokość bioder.",
    move: "Zrób szeroki krok w bok, cofnij biodro nogi wykrocznej i ugnij tylko to kolano. Druga noga zostaje prosta. Odepchnij się i wróć.",
    mistakes: ["Kolano ucieka do środka względem stopy.", "Plecy się zaokrąglają."],
  },
  "pallof-press": {
    checked: false,
    start: "Stań bokiem do linki lub gumy zamocowanej na wysokości klatki, uchwyt przy mostku, kolana miękkie.",
    move: "Wypchnij ręce prosto przed siebie, nie pozwalając obrócić tułowia. Zatrzymaj i przyciągnij z powrotem. Potem druga strona.",
    mistakes: ["Barki lub biodra skręcają się w stronę mocowania.", "Opór jest tak duży, że pochylasz się w przeciwną stronę."],
  },
  "pogo-jumps": {
    checked: false,
    start: "Stań prosto, stopy na szerokość bioder, ciężar na przodostopiu.",
    move: "Skacz nisko i szybko głównie ze stawów skokowych, kolana prawie proste. Jak najkrótszy kontakt z ziemią.",
    mistakes: ["Głębokie uginanie kolan i długie stanie na ziemi.", "Lądowanie na piętach."],
  },
  "reverse-lunge": {
    checked: false,
    start: "Stań prosto, stopy na szerokość bioder.",
    move: "Zrób krok w tył i opuść tylne kolano w stronę podłogi. Odepchnij się przednią nogą i wróć.",
    mistakes: ["Stopy lądują w jednej linii i tracisz równowagę.", "Przednia pięta odrywa się od podłogi."],
  },
  "romanian-deadlift": {
    checked: false,
    start: "Stań z ciężarem przy udach, stopy na szerokość bioder, kolana lekko ugięte.",
    move: "Cofaj biodra z prostymi plecami, ciężar sunie blisko nóg, aż poczujesz rozciągnięcie tyłu ud. Wróć, pchając biodra w przód.",
    mistakes: ["Plecy się zaokrąglają.", "Ruch zamienia się w przysiad z mocno ugiętymi kolanami."],
  },
  "seated-calf-raise": {
    checked: false,
    start: "Usiądź, przód stóp na podwyższeniu, ciężar tuż nad kolanami.",
    move: "Unieś pięty jak najwyżej, zatrzymaj, opuść powoli poniżej poziomu palców.",
    mistakes: ["Odbijanie na dole.", "Skrócony ruch bez pełnego opuszczenia."],
  },
  "side-to-side-plank": {
    checked: false,
    start: "Podpór na przedramionach, łokcie pod barkami, ciało w jednej linii.",
    move: "Obróć się do deski bocznej na jednym przedramieniu, wróć przez środek i obróć na drugą stronę.",
    mistakes: ["Biodra opadają.", "Obracają się same barki, a biodra zostają w miejscu."],
  },
  "single-leg-calf-raise": {
    checked: false,
    start: "Stań na przodzie jednej stopy na stopniu, lekko przytrzymaj się ściany.",
    move: "Unieś piętę jak najwyżej, zatrzymaj i opuść powoli poniżej stopnia.",
    mistakes: ["Kostka ucieka na zewnątrz.", "Odbijanie na dole."],
  },
  "single-leg-glute-bridge": {
    checked: false,
    start: "Leżąc na plecach, jedna stopa na podłodze, druga noga uniesiona.",
    move: "Unieś biodra z pięty stojącej nogi, trzymając miednicę poziomo. Opuść powoli.",
    mistakes: ["Miednica opada po stronie wolnej nogi.", "Wyginasz lędźwie."],
  },
  "single-leg-hip-thrust": {
    checked: false,
    start: "Górę pleców oprzyj o stabilną ławkę, jedna stopa na podłodze, druga noga w górze.",
    move: "Unieś biodra do linii tułowia, miednica poziomo. Opuść z kontrolą.",
    mistakes: ["Biodra skręcają się na bok.", "Przeprost w lędźwiach na górze."],
  },
  "single-leg-rdl": {
    checked: false,
    start: "Stań na jednej nodze z lekko ugiętym kolanem, ciężar w ręce albo bez.",
    move: "Pochyl tułów, cofając biodro, a wolną nogę wyciągnij w tył. Wróć do pionu, napinając pośladek.",
    mistakes: ["Biodro wolnej nogi otwiera się na bok.", "Plecy się zaokrąglają."],
  },
  "split-squat": {
    checked: false,
    start: "Ustaw stopy w wykroku, na szerokość bioder, tylna pięta w górze.",
    move: "Opuść tylne kolano prosto w dół i wstań, bez przestawiania stóp. Zrób serię, potem zmień nogę.",
    mistakes: ["Stopy stoją w jednej linii i chwiejesz się.", "Przednie kolano zapada się do środka."],
  },
  "standing-calf-raise": {
    checked: false,
    start: "Stań na przodzie stóp, najlepiej na stopniu, przytrzymaj się dla równowagi.",
    move: "Unieś pięty jak najwyżej, zatrzymaj i opuść powoli.",
    mistakes: ["Ciężar ucieka na zewnętrzne krawędzie stóp.", "Odbijanie na dole."],
  },
  "suitcase-carry": {
    checked: false,
    start: "Podnieś ciężar jedną ręką z prostymi plecami i stań prosto.",
    move: "Idź spokojnymi krokami, barki i biodra poziomo, ciężar nie dotyka nogi. Potem zmień rękę.",
    mistakes: ["Przechylasz się w stronę ciężaru albo od niego.", "Bark z ciężarem wędruje do ucha."],
  },
};

/** Keys that have a text, checked or not. */
export const INSTRUCTION_KEYS: readonly string[] = Object.keys(DRAFTS);

/** The text a user may see: null when there is none or nobody has checked it yet. */
export function exerciseInstructions(key: string, drafts: Readonly<Record<string, InstructionDraft>> = DRAFTS): ExerciseInstructions | null {
  const draft = Object.hasOwn(drafts, key) ? drafts[key] : undefined;
  if (!draft?.checked) return null;
  return { start: draft.start, move: draft.move, mistakes: draft.mistakes };
}

/** The list a coach reads before approving: docs/strength-instructions-review.md is this text. */
export function instructionReviewList(): string {
  const entries = Object.entries(DRAFTS).map(([key, d]) => {
    const name = exerciseByKey(key)?.namePl ?? key;
    return [
      `## ${name} (\`${key}\`) · ${d.checked ? "sprawdzone" : "szkic"}`,
      "",
      `**Ustawienie:** ${d.start}`,
      "",
      `**Ruch:** ${d.move}`,
      "",
      "**Częste błędy:**",
      "",
      ...d.mistakes.map((m) => `- ${m}`),
    ].join("\n");
  });
  return [
    "# Opisy ćwiczeń do sprawdzenia",
    "",
    "Szkice instrukcji do ćwiczeń z gotowych planów siłowych. Użytkownicy widzą tylko opisy oznaczone „sprawdzone”.",
    "Żeby zatwierdzić opis, popraw go w `packages/core/src/strength-instructions.ts`, ustaw `checked: true`",
    "i odśwież tę listę: `pnpm --filter @wydolni/core exec vitest run strength-instructions -u`.",
    "",
    entries.join("\n\n"),
    "",
  ].join("\n");
}
