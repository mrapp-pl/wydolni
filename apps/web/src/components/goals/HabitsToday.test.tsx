import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { HabitStatus } from "@wydolni/data/habits";
import { HabitsToday } from "./Habits";

describe("HabitsToday — pusty stan (#889)", () => {
  it("bez nawyków pokazuje wskazówkę z przyciskiem „Dodaj nawyk” do Celów", () => {
    const html = renderToStaticMarkup(<HabitsToday habits={[]} today="2026-11-30" onChanged={() => undefined} />);
    expect(html).toContain("Dodaj nawyk w Celach");
    expect(html).toContain("<svg");
    expect(html).toMatch(/<a[^>]*href="\/app\/cele#nawyki"[^>]*>Dodaj nawyk<\/a>/);
  });
});

describe("HabitsToday — nawyk zaliczony automatycznie (#1111)", () => {
  const auto = {
    habit: { id: "h1", name: "8000 kroków" },
    kind: "steps",
    done: true,
    checked: false,
    streak: { current: 3, best: 5, last7: 4, doneToday: true },
  } as unknown as HabitStatus;

  it("przycisk jest aria-disabled (nie disabled) i opisany powodem", () => {
    const html = renderToStaticMarkup(<HabitsToday habits={[auto]} today="2026-11-30" onChanged={() => undefined} />);
    const button = html.match(/<button[^>]*>/)?.[0] ?? "";
    expect(button).toContain('aria-disabled="true"');
    expect(button).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(button).toContain('aria-describedby="habit-auto-h1"');
    expect(html).toContain('id="habit-auto-h1"');
  });
});
