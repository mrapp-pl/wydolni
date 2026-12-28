import { useEffect, useState } from "react";
import { coachDisplayName } from "@wydolni/data/strength-coach";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { supabase } from "@/lib/supabase";

/** "Plan od trenera: <imię>"; bez imienia, po cofnięciu dostępu albo w trybie lokalnym — samo „Plan od trenera”. */
export function FromCoachLine({ coachId }: { coachId: string }) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (supabase) void coachDisplayName(supabase, coachId).then((n) => alive && setName(n));
    return () => { alive = false; };
  }, [coachId]);
  return <AppText tone="muted">{name ? t("strength.athlete.fromCoachNamed", { name }) : t("strength.athlete.fromCoach")}</AppText>;
}
