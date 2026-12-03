"use client";

import { cssVariables } from "@wydolni/ui-tokens/css";
import dynamic from "next/dynamic";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

// Ekran błędu ładuje się dopiero przy błędzie: słownik tłumaczeń nie trafia do paczki każdej strony.
const ErrorContent = dynamic(() => import("@/components/site/ErrorContent").then((m) => m.ErrorContent));

// Zastępuje layout główny przy błędzie w nim samym — musi mieć własne <html> i <body> oraz zmienne kolorów.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pl" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: cssVariables() }} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <main id="tresc" tabIndex={-1} className="mx-auto focus:outline-none flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
          <ErrorContent retry={retry} homeHref="/" />
        </main>
      </body>
    </html>
  );
}
