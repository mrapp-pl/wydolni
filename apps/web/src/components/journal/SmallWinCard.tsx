"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useEffect, useState } from "react";
import { detectWins, type SmallWin } from "@wydolni/core/small-wins";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";

/** Zdanie zwycięstwa z tekstów interfejsu (liczby podstawia komponent, wykrywa tylko `detectWins`). */
export const winText = (win: SmallWin) =>
  t(`journal.win.${win.kind}` as MessageKey, { value: win.value ?? 0 });

/** „Mała wygrana”: jedno zdanie o najważniejszym zwycięstwie względem siebie; bez zwycięstw karta jest niewidoczna. */
export function SmallWinCard({ repo, activityId }: { repo: Pick<ActivitiesRepo, "list">; activityId: string }) {
  const [win, setWin] = useState<SmallWin | null>(null);

  useEffect(() => {
    let alive = true;
    void repo.list().then((all) => {
      const current = all.find((a) => a.id === activityId);
      if (!alive || !current) return;
      setWin(detectWins(all, current)[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, [repo, activityId]);

  if (!win) return null;
  return (
    <Card className="flex flex-col gap-1" role="status">
      <SectionTitle size="lg">{t("journal.win.title")}</SectionTitle>
      <p className="text-md text-ink">{winText(win)}</p>
    </Card>
  );
}
