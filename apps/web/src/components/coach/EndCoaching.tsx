"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createCoachInviteRepo } from "@wydolni/data/coach-invite";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useSave } from "@/components/ui/useSave";
import { ATHLETES_HREF } from "@/lib/navigation";

/** The coach's side of ending the cooperation (the athlete's is in Settings, "Trener"). Access ends at once; the data stays with the athlete. */
export function EndCoaching({ client, linkId, name }: { client: WydolniClient; linkId: string; name: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const save = useSave();
  return (
    <div className="flex flex-col items-start gap-2 border-t border-line pt-4">
      <Button variant="ghost" size="sm" disabled={save.busy} onClick={() => setAsking(true)}>
        {t("coachHub.end.button")}
      </Button>
      {save.error ? <p role="alert" className="text-sm text-bad">{t("coachHub.end.error")}</p> : null}
      <ConfirmDialog
        open={asking}
        message={t("coachHub.end.confirm", { name })}
        confirmLabel={t("coachHub.end.confirmLabel")}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          void save.run(async () => {
            const res = await createCoachInviteRepo(client).revoke(linkId);
            if (!res.ok) throw new Error(res.reason);
            router.replace(ATHLETES_HREF);
          });
        }}
      />
    </div>
  );
}
