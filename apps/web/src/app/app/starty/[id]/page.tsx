import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { RaceHub } from "@/components/race/RaceHub";
import { Loading } from "@/components/plan/ui";

export const metadata: Metadata = { title: t("races.hub.open") };

// Start czyta z urządzenia komponent kliencki (tryb lokalny), więc każde id dostaje tę samą powłokę.
async function HubForParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RaceHub id={id} />;
}

export default function RaceHubPage({ params }: PageProps<"/app/starty/[id]">) {
  return (
    <Suspense fallback={<Loading text={t("common.loading")} />}>
      <HubForParams params={params} />
    </Suspense>
  );
}
