import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seriousViolations } from "@/test/axe";
import { DayStatusBadge, STATUSES } from "./PlanDayCard";

describe("DayStatusBadge", () => {
  it("każdy status jest w obszarze aria-live (zmiana jest ogłaszana po kliknięciu „Zrobione”)", () => {
    for (const status of STATUSES) {
      const html = renderToStaticMarkup(<DayStatusBadge status={status} />);
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('aria-atomic="true"');
    }
  });
  it("axe: 0 naruszeń serious/critical", async () => {
    expect(await seriousViolations(<DayStatusBadge status="done" />)).toEqual([]);
  });
});
