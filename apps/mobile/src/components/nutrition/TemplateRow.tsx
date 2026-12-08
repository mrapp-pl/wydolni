// One meal template on the phone "Templates" tab: apply (with the chosen scale), rename in place, delete after a confirm.

import { useState } from "react";
import { Alert, View } from "react-native";
import { t } from "@wydolni/ui-tokens/i18n";
import { space } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

export function TemplateRow({
  name,
  line,
  onApply,
  onRename,
  onRemove,
}: {
  name: string;
  line: string;
  onApply: () => void;
  /** Resolves to the saved name (made unique by the repo) or "" when rejected. */
  onRename: (next: string) => Promise<string>;
  onRemove: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [value, setValue] = useState(name);
  const [rejected, setRejected] = useState(false);

  async function save() {
    const saved = await onRename(value);
    if (saved === "") {
      setRejected(true);
      return;
    }
    setRejected(false);
    setRenaming(false);
  }

  function confirmRemove() {
    Alert.alert(t("nutrition.add.removeTemplateTitle"), t("nutrition.add.removeTemplateConfirm", { name }), [
      { text: t("nutrition.cancel"), style: "cancel" },
      { text: t("nutrition.add.removeTemplateYes"), style: "destructive", onPress: onRemove },
    ]);
  }

  if (renaming) {
    return (
      <View style={{ gap: space.sm }}>
        <Field label={t("nutrition.meals.templateName")} value={value} onChangeText={setValue} error={rejected ? t("nutrition.errors.required") : undefined} />
        <Button label={t("nutrition.add.renameSave")} variant="secondary" disabled={!value.trim()} onPress={() => void save()} />
        <Button
          label={t("nutrition.cancel")}
          variant="ghost"
          onPress={() => {
            setRenaming(false);
            setRejected(false);
          }}
        />
      </View>
    );
  }

  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160 }}>
          <AppText>{name}</AppText>
          <AppText variant="caption" tone="muted">
            {line}
          </AppText>
        </View>
        <Button label={t("nutrition.add.addTemplate")} variant="secondary" accessibilityLabel={t("nutrition.add.addTemplateItem", { name })} onPress={onApply} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button
          label={t("nutrition.add.renameButton")}
          variant="ghost"
          accessibilityLabel={t("nutrition.add.renameTemplate", { name })}
          onPress={() => {
            setValue(name);
            setRenaming(true);
          }}
        />
        <Button label={t("nutrition.add.removeTemplateYes")} variant="ghost" accessibilityLabel={t("nutrition.add.removeTemplate", { name })} onPress={confirmRemove} />
      </View>
    </View>
  );
}
