export type CategoryChip = { id: string; label: string; count?: number };

/**
 * Category chips as in-page anchors (`#id`) — work without JavaScript. Each target section must carry the same `id`
 * (and its own H2), so the full list stays in the HTML. Chips are 44 px tall on coarse pointers.
 */
export function CategoryChips({ chips, label }: { chips: CategoryChip[]; label: string }) {
  return (
    <nav aria-label={label}>
      <ul className="flex list-none flex-wrap gap-2 p-0">
        {chips.map((chip) => (
          <li key={chip.id}>
            <a
              href={`#${chip.id}`}
              className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm text-ink hover:border-accent pointer-coarse:min-h-11"
            >
              {chip.label}
              {chip.count !== undefined ? <span className="ml-1.5 text-muted">({chip.count})</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
