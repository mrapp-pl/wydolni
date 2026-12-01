import { t } from "@wydolni/ui-tokens/i18n";

/** Teksty karty instalacji. Karta jest kliencka i dostaje je z propsów, żeby nie ciągnąć słownika do paczki (#962). */
export function installTexts() {
  return {
    title: t("pwa.install.title"),
    text: t("pwa.install.text"),
    button: t("pwa.install.button"),
    dismiss: t("pwa.install.dismiss"),
    iosIntro: t("pwa.install.iosIntro"),
    iosStep1: t("pwa.install.iosStep1"),
    iosStep2: t("pwa.install.iosStep2"),
  };
}

export type InstallTexts = ReturnType<typeof installTexts>;
