import type { MetadataRoute } from "next";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Manifest aplikacji (instalacja na telefonie i komputerze): start w panelu, okno bez paska przeglądarki.
// Ikony w public/ wygenerowane z app/icon.svg (zwykłe i maskable z marginesem bezpieczeństwa).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t("app.name"),
    short_name: t("app.name"),
    description: t("app.description"),
    lang: "pl",
    id: "/app",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: colors.light.bg,
    theme_color: colors.light.bg,
    categories: ["sports", "health", "fitness"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: t("pwa.shortcuts.today"), url: "/app" },
      { name: t("pwa.shortcuts.plan"), url: "/app/plan" },
      { name: t("pwa.shortcuts.workout"), url: "/app/dziennik" },
      { name: t("pwa.shortcuts.walkRun"), url: "/narzedzia/marszobieg" },
    ],
  };
}
