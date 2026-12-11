"use client";

import { Button } from "@/components/ui/Button";
import { ChipLink } from "@/components/ui/ChipLink";
import { useSyncExternalStore } from "react";
import { parseFavourites } from "@wydolni/core/calc-favourites";
import { Icon } from "@/components/ui/Icon";
import { readFavouritesRaw, saveToggledFavourite, subscribeFavourites } from "./favourites";
import type { RecentItem } from "./RecentCalcs";

/** Star toggle on a tool page: adds the calculator to the favourites row on the hub (this browser only). */
export function FavouriteButton({ id, known, labels }: { id: string; known: readonly string[]; labels: { add: string; remove: string } }) {
  const raw = useSyncExternalStore(subscribeFavourites, readFavouritesRaw, () => null);
  const set = new Set(known);
  const on = parseFavourites(raw, set).includes(id);
  return (
    <Button variant="secondary" aria-pressed={on} onClick={() => saveToggledFavourite(id, set)} className="w-fit">
      <Icon name="star" size={18} fill={on ? "currentColor" : "none"} />
      {on ? labels.remove : labels.add}
    </Button>
  );
}

/** "Favourites" row for the hub, above "recently used": appears after hydration, only when there are any. */
export function FavouriteCalcs({ items, basePath, title }: { items: readonly RecentItem[]; basePath: string; title: string }) {
  const raw = useSyncExternalStore(subscribeFavourites, readFavouritesRaw, () => null);
  const ids = parseFavourites(raw, new Set(items.map((i) => i.id)));
  const shown = ids.flatMap((id) => items.filter((i) => i.id === id));
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="calc-favourites" className="flex flex-col gap-2" data-search-hide>
      <h2 id="calc-favourites" className="text-sm font-semibold text-muted">
        {title}
      </h2>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {shown.map((i) => (
          <li key={i.id} className="shrink-0">
            <ChipLink href={`${basePath}/${i.slug}`} icon={<Icon name="star" size={16} fill="currentColor" className="text-accent" />}>
              {i.name}
            </ChipLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
