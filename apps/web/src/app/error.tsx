"use client";

import dynamic from "next/dynamic";

// Ekran błędu ładuje się dopiero przy błędzie: słownik tłumaczeń nie trafia do paczki każdej strony.
const ErrorContent = dynamic(() => import("@/components/site/ErrorContent").then((m) => m.ErrorContent));

// Błąd renderowania poza panelem (strony publiczne). Layout główny zostaje, więc tylko treść.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="tresc" tabIndex={-1} className="mx-auto focus:outline-none flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <ErrorContent retry={retry} homeHref="/" />
    </main>
  );
}
