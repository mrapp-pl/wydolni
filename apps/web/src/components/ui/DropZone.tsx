import type { ComponentProps } from "react";

type DropZoneProps = Omit<ComponentProps<"div">, "onDragOver" | "onDragLeave" | "onDrop"> & {
  /** A file is currently dragged over the zone: accent border and soft fill. */
  dragging: boolean;
  onDragActive: (active: boolean) => void;
  /** Called with the drop event (default is already prevented). */
  onFiles: (event: React.DragEvent<HTMLDivElement>) => void;
  /** Resting border: `line` (quiet, inside a form) or `muted` (stronger, the screen's main drop target). */
  emphasis?: "line" | "muted";
  /** Tighter padding and gap for a zone inside a card that already has its own heading. */
  compact?: boolean;
};

/** Shared dashed drop target for file import (one look for journal import and GPX course upload). Keyboard path stays a real button inside. */
export function DropZone({ dragging, onDragActive, onFiles, emphasis = "line", compact = false, className, ...props }: DropZoneProps) {
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        onDragActive(true);
      }}
      onDragLeave={() => onDragActive(false)}
      onDrop={(event) => {
        event.preventDefault();
        onDragActive(false);
        onFiles(event);
      }}
      className={[
        "flex flex-wrap items-center gap-y-2 rounded-control border border-dashed transition-colors",
        compact ? "gap-x-3 px-3 py-2" : "gap-x-4 px-4 py-3",
        dragging ? "border-accent bg-accent-soft" : emphasis === "muted" ? "border-muted/50" : "border-line",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}
