import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ActivityDetail } from "@/components/journal/ActivityDetail";
import { Loading } from "@/components/plan/ui";

export const metadata: Metadata = { title: t("panel.journal.title") };

// Trening czyta z urządzenia komponent kliencki (tryb lokalny), więc każde id dostaje tę samą powłokę
// (bez generateStaticParams). Menu panelu jest w <Suspense> w layoucie, więc nie blokuje prerenderu.
async function DetailForParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ActivityDetail id={id} />;
}

export default function ActivityPage({ params }: PageProps<"/app/dziennik/[id]">) {
  return (
    <Suspense fallback={<Loading text={t("journal.loading")} />}>
      <DetailForParams params={params} />
    </Suspense>
  );
}
