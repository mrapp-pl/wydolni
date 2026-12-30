"use client";

import { useRouter } from "next/navigation";
import { effectiveModules } from "@wydolni/core/app-modules";
import { modulesWithGym, showGymInvite } from "@wydolni/core/gym-invite";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SaveError } from "@/components/ui/SaveError";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useSave } from "@/components/ui/useSave";
import { useHasCoachOrPending, useStrengthOn } from "@/lib/coaching";
import { dismissGymInvite, useGymInviteDismissed } from "@/lib/gym-invite";
import { saveModules, useModules, useModulesReady } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";
import { READY_PLANS_HREF } from "./StrengthModuleHint";

/** Tells a runner that there are ready strength plans, and opens them in one tap (#2439). Nothing for anyone else. */
export function GymInviteCard({ className }: { className?: string }) {
  const router = useRouter();
  const chosen = useModules();
  const ready = useModulesReady();
  const modules = effectiveModules(chosen, useUserType());
  const strengthOn = useStrengthOn();
  const coached = useHasCoachOrPending();
  const dismissed = useGymInviteDismissed();
  const save = useSave();
  if (!showGymInvite({ ready: ready && coached !== null, modules, strengthOn, coached: coached === true, dismissed })) return null;
  return (
    <Card className={["flex flex-col gap-3", className].filter(Boolean).join(" ")}>
      <SectionTitle>{t("strength.invite.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("strength.invite.text")}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={save.busy}
          onClick={() =>
            void save.run(async () => {
              await saveModules(modulesWithGym(modules));
              router.push(READY_PLANS_HREF);
            })
          }
        >
          {t("strength.invite.pick")}
        </Button>
        <Button variant="ghost" onClick={dismissGymInvite}>
          {t("strength.invite.later")}
        </Button>
      </div>
      <SaveError show={save.error} />
    </Card>
  );
}
