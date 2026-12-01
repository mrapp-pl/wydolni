import type { ReactNode } from "react";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";

type EmptyScreenProps = { empty: MessageKey; icon: IconName; action?: ReactNode };

/** Ekran modułu bez danych (tytuł daje nagłówek nawigacji). */
export function EmptyScreen({ empty, icon, action }: EmptyScreenProps) {
  return (
    <Screen>
      <Card>
        <EmptyState icon={icon} text={t(empty)} action={action} />
      </Card>
    </Screen>
  );
}
