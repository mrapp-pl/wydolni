import type { Metadata } from "next";
import { Suspense } from "react";
import { exerciseFilterQuery, readExerciseFilter } from "@wydolni/core/strength-browse";
import { exerciseByKey } from "@wydolni/core/strength-catalog";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { ExerciseDetail } from "@/components/strength/ExerciseDetail";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PanelSkeleton } from "@/components/ui/Skeleton";

type Props = PageProps<"/app/silownia/cwiczenia/[key]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: exerciseByKey((await params).key)?.namePl ?? t("strength.browse.title") };
}

// The server picks the exercise, so its name and facts come with the page. The list's filters travel in the address:
// "Baza ćwiczeń" above the title leads back to the same results.
async function ForParams({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ key }, search] = await Promise.all([params, searchParams]);
  const get = (name: string) => {
    const value = search[name];
    return typeof value === "string" ? value : null;
  };
  const listHref = `/app/silownia/cwiczenia${exerciseFilterQuery(readExerciseFilter({ get }))}`;
  const exercise = exerciseByKey(key);
  if (exercise === null) {
    return (
      <PanelPage title={t("strength.browse.title")}>
        <EmptyState
          icon="search"
          text={t("strength.browse.unknown")}
          action={<ButtonLink href="/app/silownia/cwiczenia">{t("strength.browse.open")}</ButtonLink>}
        />
      </PanelPage>
    );
  }
  return (
    <PanelPage title={exercise.namePl} meta={<span lang="en">{exercise.nameEn}</span>} back={{ href: listHref, label: t("strength.browse.title") }}>
      <ExerciseDetail exercise={exercise} />
    </PanelPage>
  );
}

export default function ExercisePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PanelSkeleton variant="cards" />}>
      <ForParams params={params} searchParams={searchParams} />
    </Suspense>
  );
}
