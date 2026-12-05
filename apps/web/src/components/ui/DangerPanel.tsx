import type { ComponentProps } from "react";

/** Wspólny panel potwierdzenia czynności nieodwracalnych (usuwanie): czerwona linia + miękkie tło, promień karty. */
export const DANGER_PANEL_SURFACE = "flex flex-col gap-3 rounded-card border border-bad bg-bad-soft p-4";

type DangerPanelProps = ComponentProps<"div"> & {
  /** `form` — gdy panel zawiera pole potwierdzenia i wysyła się klawiszem Enter. */
  as?: "div" | "form";
};

export function DangerPanel({ as: Tag = "div", className, ...props }: DangerPanelProps) {
  const Element = Tag as "div";
  return <Element className={[DANGER_PANEL_SURFACE, className].filter(Boolean).join(" ")} {...props} />;
}
