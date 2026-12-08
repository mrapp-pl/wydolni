"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useEffect, useState } from "react";
import { recordShareCard, type RecordShareCard as Card_ } from "@wydolni/core/record-share";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { shareImageFile } from "./shareImage";
import { recordImage } from "./recordImage";
import { shortDate } from "./format";

/** „Udostępnij rekord”: widoczny tylko dla własnego rekordu (nie Strava). Obraz powstaje w przeglądarce po kliknięciu. */
export function RecordShareCard({ repo, activityId }: { repo: Pick<ActivitiesRepo, "list">; activityId: string }) {
  const [card, setCard] = useState<Card_ | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void repo.list().then((all) => {
      const current = all.find((a) => a.id === activityId);
      if (alive && current) setCard(recordShareCard(current, all));
    });
    return () => {
      alive = false;
    };
  }, [repo, activityId]);

  if (!card) return null;
  const distance = t(`journal.recordShare.distance.${card.distanceId}` as MessageKey);

  async function share(download: boolean) {
    if (!card) return;
    setStatus(null);
    const blob = await recordImage(card, {
      title: t("journal.recordShare.imageTitle"),
      distance,
      timeLabel: shortDate(card.date),
      stats: [{ value: t("journal.recordShare.pace", { pace: card.pace }), label: "" }],
      footer: t("journal.recordShare.imageFooter"),
    });
    const outcome = await shareImageFile(blob, `wydolni-rekord-${card.distanceId}-${card.date}.png`, t("journal.recordShare.imageTitle"), download);
    if (outcome === "cancelled") return;
    if (outcome === "failed") setStatus({ tone: "error", text: t("journal.recordShare.failed") });
    else setStatus({ tone: "ok", text: t("journal.recordShare.shared") });
  }

  return (
    <Card className="flex flex-col gap-2">
      <SectionTitle size="lg">{t("journal.recordShare.title", { distance, time: card.time })}</SectionTitle>
      <p className="text-sm text-muted">{t("journal.recordShare.hint")}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void share(false)}>{t("journal.recordShare.share")}</Button>
        <Button variant="secondary" onClick={() => void share(true)}>
          {t("journal.recordShare.download")}
        </Button>
      </div>
      {status ? (
        <p className={["text-md", status.tone === "ok" ? "text-ok" : "text-bad"].join(" ")} role={status.tone === "ok" ? "status" : "alert"}>
          {status.text}
        </p>
      ) : null}
    </Card>
  );
}
