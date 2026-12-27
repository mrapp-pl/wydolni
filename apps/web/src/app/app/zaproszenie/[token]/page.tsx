import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Loading } from "@/components/plan/ui";
import { PanelPage } from "@/components/panel/PanelPage";
import { CoachInviteAccept } from "@/components/settings/CoachInviteAccept";
import { coachInviteToken } from "@/components/settings/coach-invite-schema";
import { coachInvitesEnabled } from "@/lib/supabase/config";

// Token jest w adresie: bez Referer do innych stron (link jednorazowy, ale nie zostawiamy go w cudzych logach).
export const metadata: Metadata = { title: t("coachInvite.accept.title"), referrer: "no-referrer" };

async function AcceptForParams({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const parsed = coachInviteToken.safeParse(token);
  return <CoachInviteAccept token={parsed.success ? parsed.data : null} />;
}

/** Trener przyjmuje zaproszenie do planu siłowego (§4a, etap 3). Wyłączone flagą = 404 (fail-closed). */
export default function CoachInvitePage({ params }: PageProps<"/app/zaproszenie/[token]">) {
  if (!coachInvitesEnabled()) notFound();
  return (
    <PanelPage title={t("coachInvite.accept.title")} lead={t("coachInvite.accept.lead")}>
      <Suspense fallback={<Loading text={t("coachInvite.accept.loading")} />}>
        <AcceptForParams params={params} />
      </Suspense>
    </PanelPage>
  );
}
