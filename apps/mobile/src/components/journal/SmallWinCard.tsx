// "Small win" after a logged run (same core rules as the web card): one neutral sentence, hidden when there is no win.
// Only the user's own rows; the text comes from the shared strings, the win is picked by `topWinFor` in core.

import { useEffect, useState } from "react";
import { topWinFor, type SmallWin } from "@wydolni/core/small-wins";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

const winText = (win: SmallWin) => t(`journal.win.${win.kind}` as MessageKey, { value: win.value ?? 0 });

export function SmallWinCard({ repo, activityId }: { repo: Pick<ActivitiesRepo, "list">; activityId: string }) {
  const [win, setWin] = useState<SmallWin | null>(null);

  useEffect(() => {
    let alive = true;
    void repo
      .list()
      .then((all) => {
        if (alive) setWin(topWinFor(all, activityId));
      })
      .catch(() => {
        // No card on a read error: the rest of the screen stays usable.
      });
    return () => {
      alive = false;
    };
  }, [repo, activityId]);

  if (!win) return null;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("journal.win.title")}
      </AppText>
      <AppText accessibilityLiveRegion="polite">{winText(win)}</AppText>
    </Card>
  );
}
