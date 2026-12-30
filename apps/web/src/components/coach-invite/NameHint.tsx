"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createProfileRepo } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { useAccount } from "@/lib/account";
import { getStore } from "@/lib/data";

/** Does the signed-in person's profile have no name? No profile row or a failed read = no (nothing to ask for). */
export async function isNameMissing(): Promise<boolean> {
  try {
    const profile = await createProfileRepo(getStore()).get();
    return profile !== null && !profile.display_name?.trim();
  } catch {
    return false;
  }
}

/** One quiet line with the way to the name field; absent when the name is there or nobody is signed in. */
export function NameHint() {
  const signedIn = useAccount().status === "signedIn";
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    void isNameMissing().then((value) => {
      if (alive) setMissing(value);
    });
    return () => {
      alive = false;
    };
  }, [signedIn]);
  if (!signedIn || !missing) return null;
  return (
    <p className="text-sm text-muted">
      {t("coachInvite.nameHint")}{" "}
      <Link href="/app/profil" className="text-ink underline underline-offset-2 hover:text-accent">
        {t("coachInvite.nameLink")}
      </Link>
    </p>
  );
}
