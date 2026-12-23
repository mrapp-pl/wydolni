"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { Icon } from "@/components/ui/Icon";
import { useAiStatus } from "@/lib/ai-status";
import { panelNav, showsBackToMore } from "@/lib/navigation";
import { useCoachesAnyone, useProgramFromCoach } from "@/lib/coaching";
import { useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";

/** Link powrotny do „Więcej” na wąskim ekranie — tylko na ekranach, które w danym trybie są w „Więcej”. */
export function BackToMore() {
  const pathname = usePathname();
  const nav = panelNav(useUserType(), { assistant: useAiStatus().status.visible, modules: useModules(), athletes: useCoachesAnyone(), strength: useProgramFromCoach() });
  if (!showsBackToMore(pathname, nav.more)) return null;
  return (
    <Link
      href="/app/wiecej"
      className="-my-2 flex min-h-10 pointer-coarse:min-h-11 w-fit items-center gap-1 text-sm font-medium text-muted hover:text-ink wide:hidden"
    >
      <Icon name="arrowLeft" size={18} />
      {t("nav.more")}
    </Link>
  );
}
