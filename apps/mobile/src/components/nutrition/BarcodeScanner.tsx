// Skaner kodów kreskowych (EAN/UPC) → produkt z Open Food Facts przez serwer Wydolni → podgląd → zapis jako własny
// produkt na 100 g z atrybucją ODbL. Obraz z aparatu nie jest nigdzie zapisywany ani wysyłany — tylko odczytany kod.

import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useRef, useState } from "react";
import { Modal, View } from "react-native";
import { OFF, isBarcode, offProductPage, type OffFood } from "@wydolni/core/off";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { openExternal } from "@/lib/openExternal";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { useAppTheme } from "@/theme";
import { offAvailable, offLookup } from "./offClient";
import { Note, fmt } from "./parts";

type State =
  | { kind: "scanning" }
  | { kind: "loading"; code: string }
  | { kind: "found"; food: OffFood }
  | { kind: "message"; text: string; tone: "info" | "warn" };

/** Atrybucja ODbL (link do produktu w OFF i do licencji) — przy każdym produkcie z Open Food Facts. */
export function OffAttribution({ code }: { code?: string | null }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
      <TextLink label={t("nutrition.off.attribution")} variant="caption" tone="muted" underline onPress={() => void openExternal(code ? offProductPage(code) : OFF.base)} />
      <AppText variant="caption" tone="muted">
        ·
      </AppText>
      <TextLink label={t("nutrition.off.license")} variant="caption" tone="muted" underline onPress={() => void openExternal(OFF.licenseUrl)} />
    </View>
  );
}

export function BarcodeScanner({ visible, onClose, onSave }: { visible: boolean; onClose: () => void; onSave: (food: OffFood) => Promise<void> }) {
  const { c } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: "scanning" });
  // Kamera zgłasza ten sam kod wiele razy na sekundę — blokada do czasu odpowiedzi.
  const busy = useRef(false);

  async function scanned(result: BarcodeScanningResult) {
    if (busy.current || state.kind !== "scanning") return;
    const code = result.data.trim();
    if (!isBarcode(code)) return;
    busy.current = true;
    setState({ kind: "loading", code });
    const res = await offLookup(code);
    if (res.kind === "ok") {
      const food = res.products[0];
      setState(food ? { kind: "found", food } : { kind: "message", text: t("nutrition.barcode.notFound"), tone: "info" });
    } else {
      setState({
        kind: "message",
        tone: "warn",
        text: res.kind === "rateLimited" ? t("nutrition.off.rateLimited") : res.kind === "unavailable" ? t("nutrition.barcode.needsServer") : t("nutrition.off.error"),
      });
    }
    busy.current = false;
  }

  function close() {
    setState({ kind: "scanning" });
    onClose();
  }

  const again = () => setState({ kind: "scanning" });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <AppText variant="title">{t("nutrition.barcode.title")}</AppText>
          <Button label={t("nutrition.barcode.close")} variant="ghost" onPress={close} />
        </View>

        {!offAvailable ? (
          <Note text={t("nutrition.barcode.needsServer")} tone="warn" />
        ) : !permission ? (
          <LoadingState />
        ) : !permission.granted ? (
          <View style={{ gap: space.md }}>
            <Note text={permission.canAskAgain ? t("nutrition.barcode.permission") : t("nutrition.barcode.denied")} />
            {permission.canAskAgain ? <Button label={t("nutrition.barcode.grant")} onPress={() => void requestPermission()} /> : null}
          </View>
        ) : state.kind === "scanning" || state.kind === "loading" ? (
          <View style={{ gap: space.md, flex: 1 }}>
            <View style={{ flex: 1, maxHeight: 420, borderRadius: radius.card, overflow: "hidden", backgroundColor: c.lane }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }}
                onBarcodeScanned={state.kind === "scanning" ? (r) => void scanned(r) : undefined}
              />
            </View>
            <AppText tone="muted">{state.kind === "loading" ? t("nutrition.barcode.lookingUp") : t("nutrition.barcode.aim")}</AppText>
          </View>
        ) : state.kind === "found" ? (
          <Card>
            <AppText variant="caption" tone="muted">
              {t("nutrition.off.picked")}
            </AppText>
            <AppText variant="label">{state.food.brand ? `${state.food.name} (${state.food.brand})` : state.food.name}</AppText>
            <AppText variant="number">{t("nutrition.off.per100", { kcal: fmt(state.food.kcal, 0) })}</AppText>
            <AppText variant="caption" tone="muted">
              {t("nutrition.macroLine", { protein: fmt(state.food.proteinG ?? 0), carbs: fmt(state.food.carbsG ?? 0), fat: fmt(state.food.fatG ?? 0) })}
            </AppText>
            <OffAttribution code={state.food.code} />
            <AppText variant="caption" tone="muted">
              {t("nutrition.off.note")}
            </AppText>
            <Button
              label={t("nutrition.barcode.save")}
              onPress={() => {
                const food = state.food;
                void onSave(food).then(close);
              }}
            />
            <Button label={t("nutrition.barcode.again")} variant="secondary" onPress={again} />
          </Card>
        ) : (
          <View style={{ gap: space.md }}>
            <Note text={state.text} tone={state.tone} />
            <Button label={t("nutrition.barcode.again")} variant="secondary" onPress={again} />
          </View>
        )}
      </View>
    </Modal>
  );
}
