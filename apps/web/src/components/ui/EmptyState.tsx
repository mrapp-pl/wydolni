import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type EmptyStateProps = {
  icon: IconName;
  /** Jedno zdanie: co tu będzie albo co zrobić. Bez przykładowych (fałszywych) danych. */
  text: string;
  /** Opcjonalna akcja — tylko taka, która naprawdę działa. */
  action?: ReactNode;
};

export function EmptyState({ icon, text, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-6 text-center">
      <Icon name={icon} size={24} className="text-muted" />
      <p className="max-w-prose text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}
