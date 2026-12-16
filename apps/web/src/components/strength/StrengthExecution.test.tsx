// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StrengthExecution } from "./StrengthExecution";
import { strengthRepo } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthExecution />));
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

  it("objętość tydzień po tygodniu (#2225): wiersz na każdy tydzień planu, tylko gdy tygodni jest więcej niż jeden", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Blok", weeks: 2 });
    const s1 = await repo.addSession(program.id, 1, "A");
    const s2 = await repo.addSession(program.id, 2, "A");
    const base = { reps_text: "10", sets: 2, rir: "rir2", load_text: "40kg" };
    const p1 = await repo.addPrescription(s1.id, { exercise: "przysiad", ...base });
    await repo.addPrescription(s2.id, { exercise: "przysiad", ...base, load_text: "50kg" });
    await repo.logSet(p1.id, { set_no: 1 });
    await repo.setExerciseStatus(p1.id, "done");
    const text = (await render()).textContent ?? "";
    expect(text).toContain("Objętość tydzień po tygodniu");
    expect(text).toContain("Tydzień 1: 400 z 800 kg");
    expect(text).toContain("Tydzień 2: 0 z 1000 kg");
  });

  it("lżejszy tydzień w planie (#2228): podpis w pasku i w tytule podsumowania, nie sam kolor", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Blok", weeks: 2 });
    const s1 = await repo.addSession(program.id, 1, "A");
    const s2 = await repo.addSession(program.id, 2, "A");
    await repo.addPrescription(s1.id, { exercise: "przysiad", reps_text: "10", sets: 4, rir: "rir2", load_text: "100kg" });
    const p2 = await repo.addPrescription(s2.id, { exercise: "przysiad", reps_text: "10", sets: 2, rir: "rir2", load_text: "80kg" });
    await repo.logSet(p2.id, { set_no: 1 }); // week 2 becomes the current week (latest with logs)
    const text = (await render()).textContent ?? "";
    expect(text).toContain("Tydzień 2: 800 z 1600 kg · lżejszy tydzień (−60\u00a0%\u00a0planu)");
    expect(text).toContain("Podsumowanie tygodnia 2 · lżejszy tydzień (−60\u00a0%\u00a0planu)");
    expect(text).not.toContain("Tydzień 1: 0 z 4000 kg · lżejszy");
  });

  it("bez paska objętości przy jednym tygodniu", async () => {
    await seed();
    expect((await render()).textContent).not.toContain("Objętość tydzień po tygodniu");
  });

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
});
