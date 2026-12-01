"use client";

import { ErrorContent } from "@/components/site/ErrorContent";

// Błąd renderowania w panelu: layout panelu (nawigacja) zostaje, użytkownik może ponowić albo wrócić do /app.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto w-full max-w-content px-4 py-6 sm:px-6">
      <ErrorContent retry={retry} homeHref="/app" />
    </div>
  );
}
