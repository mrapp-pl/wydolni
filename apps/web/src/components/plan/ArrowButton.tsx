import type { ComponentProps } from "react";
import { Button } from "../ui/Button";

/** Strzałka poprzedni/następny okres: na ekranie dotykowym min. 44×44 px. */
export function ArrowButton({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button variant="secondary" size="sm" className={["pointer-coarse:min-w-11", className].filter(Boolean).join(" ")} {...props} />;
}
