"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { InstallTexts } from "./install-texts";
import {
  dismissInstallNudge,
  INSTALL_NUDGE_KEY,
  installMode,
  isIosDevice,
  parseInstallNudge,
  recordInstallNudgeUse,
  shouldShowInstallNudge,
  type InstallNudgeState,
} from "@/lib/pwa-install";
import { SectionTitle } from "@/components/ui/SectionTitle";

type InstallPromptEvent = Event & { prompt: () => Promise<void> };

/** Karta „Zainstaluj aplikację”: natywne okno (Chrome/Android) albo instrukcja dla iOS; ukryta w trybie standalone. */
export function InstallCard({ nudge = false, texts }: { nudge?: boolean; texts: InstallTexts }) {
  // Wariant „nudge” (pod narzędziem): po 2. użyciu, do odrzucenia; stan tylko w tym urządzeniu.
  const [nudgeState, setNudgeState] = useState<InstallNudgeState | null>(null);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(true);
  // Początkowo „standalone”, więc serwer i pierwszy render klienta dają to samo (nic); iOS znamy od razu.
  const [ios] = useState(() => typeof navigator !== "undefined" && isIosDevice(navigator.userAgent, navigator.maxTouchPoints));

  useEffect(() => {
    if (!nudge) return;
    let state: InstallNudgeState;
    try {
      state = recordInstallNudgeUse(parseInstallNudge(window.localStorage.getItem(INSTALL_NUDGE_KEY)));
      window.localStorage.setItem(INSTALL_NUDGE_KEY, JSON.stringify(state));
    } catch {
      return; // brak localStorage (tryb prywatny) = bez zachęty
    }
    // Odczyt localStorage możliwy dopiero po hydratacji — inaczej serwer i klient wyrenderowałyby co innego.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNudgeState(state);
  }, [nudge]);

  function dismiss() {
    if (!nudgeState) return;
    const next = dismissInstallNudge(nudgeState);
    setNudgeState(next);
    try {
      window.localStorage.setItem(INSTALL_NUDGE_KEY, JSON.stringify(next));
    } catch {
      // zostaje ukryte do końca wizyty
    }
  }

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const nav = navigator as Navigator & { standalone?: boolean };
    const update = () => setStandalone(media.matches || nav.standalone === true);
    update();
    media.addEventListener("change", update);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => setStandalone(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const mode = installMode({ standalone, hasPrompt: prompt !== null, ios });
  if (mode === "hidden") return null;
  if (nudge && (!nudgeState || !shouldShowInstallNudge(nudgeState))) return null;

  return (
    <Card className={nudge ? "mt-6" : "mb-4"}>
      <SectionTitle>{texts.title}</SectionTitle>
      <p className="mt-1 text-sm text-muted">{texts.text}</p>
      {mode === "prompt" ? (
        <Button
          className="mt-3"
          onClick={async () => {
            await prompt?.prompt();
            setPrompt(null);
          }}
        >
          {texts.button}
        </Button>
      ) : (
        <div className="mt-3 text-sm text-ink">
          <p>{texts.iosIntro}</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>{texts.iosStep1}</li>
            <li>{texts.iosStep2}</li>
          </ol>
        </div>
      )}
      {nudge ? (
        <Button variant="secondary" size="sm" className="mt-3" onClick={dismiss}>
          {texts.dismiss}
        </Button>
      ) : null}
    </Card>
  );
}
