// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StrengthExecution, ownExecutionSource, type ExecutionSource } from "./StrengthExecution";
import { strengthRepo } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(props: Parameters<typeof StrengthExecution>[0] = {}): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthExecution {...props} />));
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  return host;
}

async function seed() {
  const repo = strengthRepo();
  const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
  const session = await repo.addSession(program.id, 1, "A");
  const base = { reps_text: "10", sets: 2, rir: "rir2", load_text: "40kg" };
  const a = await repo.addPrescription(session.id, { exercise: "hip thrust", ...base });
  const b = await repo.addPrescription(session.id, { exercise: "przysiad", ...base });
  const c = await repo.addPrescription(session.id, { exercise: "wiosłowanie", ...base });
  return { a, b, c };
}

describe("StrengthExecution (#2021)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => { document.body.innerHTML = ""; });

  it("pusty stan bez planu", async () => {
    const host = await render();
    expect(host.textContent).toContain("Nie ma jeszcze planu do pokazania");
  });

  it("trzy stany słowami: zgodnie z planem, zmienione, pominięte; notatka czeka na odpowiedź", async () => {
    const { a, b, c } = await seed();
    const repo = strengthRepo();
    await repo.logSet(a.id, { set_no: 1 });
    await repo.logSet(a.id, { set_no: 2 });
    await repo.setExerciseStatus(a.id, "done");
    await repo.logSet(b.id, { set_no: 1, load_kg: 35 });
    await repo.logSet(b.id, { set_no: 2 });
    await repo.setAthleteNote(b.id, "Zbyt ciężko, zmieniłem ciężar");
    await repo.setExerciseStatus(c.id, "skipped");
    const host = await render();
    const text = host.textContent ?? "";
    expect(text).toContain("Zgodnie z planem");
    expect(text).toContain("Zmienione");
    expect(text).toContain("inny ciężar");
    expect(text).toContain("Pominięte");
    expect(text).toContain("Zbyt ciężko, zmieniłem ciężar");
    expect(text).toContain("Czeka na odpowiedź");
    expect(text).toContain("Notatki bez odpowiedzi: 1");
  });

  it("ćwiczenie bez nazwy jest tylko w edytorze: tu nie czeka na wykonanie i nie liczy się do serii", async () => {
    const { a } = await seed();
    const repo = strengthRepo();
    await repo.addPrescription(a.session_id, { exercise: "", reps_text: "10", sets: 5 });
    const host = await render();
    expect([...host.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["hip thrust", "przysiad", "wiosłowanie"]);
    expect(host.textContent).toContain("0 z 6");
  });

  it("odpowiedź trenera zapisuje się w danych lokalnych", async () => {
    const { b } = await seed();
    const repo = strengthRepo();
    await repo.logSet(b.id, { set_no: 1 });
    await repo.setAthleteNote(b.id, "Bolało kolano");
    const host = await render();
    const area = host.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      setter.call(area, "Zmniejsz ciężar o 5 kg");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const save = [...host.querySelectorAll("button")].find((x) => x.textContent === "Zapisz odpowiedź") as HTMLButtonElement;
    await act(async () => { save.click(); await new Promise((r) => setTimeout(r, 20)); });
    const log = (await repo.history()).find((h) => h.log.prescriptionId === b.id)?.log;
    expect(log?.coachReply).toBe("Zmniejsz ciężar o 5 kg");
  });
  it("źródło trenera (#2084): wysyła id dziennika, pokazuje odmowę i nie ma linku do edytora", async () => {
    const { b } = await seed();
    const repo = strengthRepo();
    await repo.logSet(b.id, { set_no: 1 });
    await repo.setAthleteNote(b.id, "Bolało kolano");
    const calls: [string, string, string][] = [];
    const source: ExecutionSource = {
      ...ownExecutionSource,
      reply: async (rx, logId, text) => { calls.push([rx, logId, text]); return false; },
    };
    const host = await render({ source, editorHref: null });
    expect(host.querySelector('a[href="/app/trener/silowy"]')).toBeNull();
    const area = host.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area, "Odpuść dziś");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const save = [...host.querySelectorAll("button")].find((x) => x.textContent === "Zapisz odpowiedź") as HTMLButtonElement;
    await act(async () => { save.click(); await new Promise((r) => setTimeout(r, 20)); });
    const logId = (await repo.history()).find((h) => h.log.prescriptionId === b.id)?.log.id;
    expect(calls).toEqual([[b.id, logId, "Odpuść dziś"]]);
    expect(host.textContent).toContain("sportowiec mógł cofnąć dostęp");
    expect(host.textContent).not.toContain("Odpowiedź zapisana.");
  });

  it("pasek tygodni: kg z etykietą lżejszego tygodnia (#2228)", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Blok", weeks: 2 });
    for (const [week, load] of [[1, "100kg"], [2, "50kg"]] as const) {
      const session = await repo.addSession(program.id, week, "A");
      await repo.addPrescription(session.id, { exercise: "przysiad", reps_text: "10", sets: 2, rir: "rir2", load_text: load });
    }
    const text = (await render()).textContent ?? "";
    expect(text).toContain("Tydzień 1: 0 z 2000 kg");
    expect(text).toContain("Tydzień 2: 0 z 1000 kg");
    expect(text).toContain("lżejszy tydzień (−50\u00a0% planu)");
  });

  it("pasek tygodni: serie, gdy plan bez ciężarów (#2232)", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Własna masa", weeks: 2 });
    for (const week of [1, 2]) {
      const session = await repo.addSession(program.id, week, "A");
      await repo.addPrescription(session.id, { exercise: "pompki", reps_text: "10", sets: 3, rir: "rir2", load_text: "" });
    }
    const text = (await render()).textContent ?? "";
    expect(text).toContain("Tydzień 1: 0 z 3 serii");
    expect(text).not.toContain("lżejszy tydzień");
  });

  describe("nowe notatki dla trenera (#2091)", () => {
    const marker = (host: HTMLElement) => [...host.querySelectorAll("span")].filter((x) => x.textContent === "Nowa").length;

    it("oznacza nieotwartą notatkę jako nową, po otwarciu pamięta ją na tym urządzeniu, zmieniona notatka wraca", async () => {
      const { b } = await seed();
      const repo = strengthRepo();
      await repo.logSet(b.id, { set_no: 1 });
      await repo.setAthleteNote(b.id, "Bolało kolano");
      const first = await render({ trackSeen: true });
      expect(marker(first)).toBe(1);
      expect(window.localStorage.getItem("wydolni:strengthCoachSeenNotes")).not.toBeNull();
      document.body.innerHTML = "";

      const second = await render({ trackSeen: true });
      expect(marker(second)).toBe(0);
      expect(second.textContent).toContain("Czeka na odpowiedź"); // still waiting, just not new
      document.body.innerHTML = "";

      await repo.setAthleteNote(b.id, "Bolało kolano, dziś też biodro");
      const third = await render({ trackSeen: true });
      expect(marker(third)).toBe(1);
    });

    it("po odpowiedzi znacznik znika", async () => {
      const { b } = await seed();
      const repo = strengthRepo();
      await repo.logSet(b.id, { set_no: 1 });
      await repo.setAthleteNote(b.id, "Bolało kolano");
      await repo.setCoachReply(b.id, "Zmniejsz ciężar");
      const host = await render({ trackSeen: true });
      expect(marker(host)).toBe(0);
    });

    it("inny tydzień pokazuje liczbę nowych notatek na przycisku", async () => {
      const repo = strengthRepo();
      const program = await repo.createProgram({ title: "Dwa tygodnie", weeks: 2 });
      const w1 = await repo.addSession(program.id, 1, "A");
      const w2 = await repo.addSession(program.id, 2, "A");
      const base = { reps_text: "10", sets: 2, rir: "rir2", load_text: "40kg" };
      const a = await repo.addPrescription(w1.id, { exercise: "hip thrust", ...base });
      const c = await repo.addPrescription(w1.id, { exercise: "wykrok", ...base });
      const b = await repo.addPrescription(w2.id, { exercise: "przysiad", ...base });
      await repo.setAthleteNote(a.id, "Za lekko");
      await repo.setExerciseStatus(c.id, "skipped");
      await repo.setAthleteNote(c.id, "Brak hantli");
      await repo.logSet(b.id, { set_no: 1 }); // latest week with a record opens first
      const host = await render({ trackSeen: true });
      const chips = [...host.querySelectorAll('[role="group"] button')].map((x) => x.textContent);
      expect(chips).toContain("Tydzień 1 · 2 nowe notatki");
      expect(chips).toContain("Tydzień 2");
    });

    it("własny plan (bez trackSeen) nie pokazuje znaczników i niczego nie zapisuje", async () => {
      const { b } = await seed();
      const repo = strengthRepo();
      await repo.logSet(b.id, { set_no: 1 });
      await repo.setAthleteNote(b.id, "Bolało kolano");
      const host = await render();
      expect(marker(host)).toBe(0);
      expect(window.localStorage.getItem("wydolni:strengthCoachSeenNotes")).toBeNull();
    });
  });
});
