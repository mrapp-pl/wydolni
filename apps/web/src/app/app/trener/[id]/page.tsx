import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { AthleteScreen } from "@/components/assistant/CoachScreen";
import { Loading } from "@/components/plan/ui";

export const metadata: Metadata = { title: t("assistant.coach.title") };

// Kartę czyta komponent kliencki z danych użytkownika, więc każde id dostaje tę samą powłokę
// (bez generateStaticParams) — jak szczegóły treningu w /app/dziennik/[id].
async function CardForParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AthleteScreen id={id} />;
}

export default function AthletePage({ params }: PageProps<"/app/trener/[id]">) {
  return (
    <Suspense fallback={<Loading text={t("assistant.loading")} />}>
      <CardForParams params={params} />
    </Suspense>
  );
}
