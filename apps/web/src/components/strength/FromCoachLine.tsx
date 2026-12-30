"use client";

import { useEffect, useState } from "react";
import { coachDisplayName } from "@wydolni/data/strength-coach";
import { t } from "@wydolni/ui-tokens/i18n";
import { browserClient } from "@/lib/supabase/client";

/**
 * "Plan od trenera: <imię>" under the program title. Reads only the coach's display name (linked-profiles view);
 * without a name, a revoked link or local mode it stays the plain "Plan od trenera" (local mode never renders this).
 */
export function FromCoachLine({ coachId }: { coachId: string }) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const client = browserClient();
    if (client) void coachDisplayName(client, coachId).then((n) => alive && setName(n));
    return () => { alive = false; };
  }, [coachId]);
  return <p className="text-sm text-muted">{name ? t("strength.athlete.fromCoachNamed", { name }) : t("strength.athlete.fromCoach")}</p>;
}
