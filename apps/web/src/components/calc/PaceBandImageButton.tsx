"use client";

import { useState } from "react";
import type { PaceScenario } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { PACE_BAND_IMAGE, drawPaceBandImage, paceBandImageRows } from "./paceBandImage";

/** "Download as image": renders the plan scenario to a canvas PNG sized for a phone lock screen. Works offline, no dependency. */
export interface PaceBandImageTexts {
  button: string;
  /** with a `{file}` placeholder */
  done: string;
  error: string;
}

export function PaceBandImageButton({ scenario, fileName, heading, texts }: { scenario: PaceScenario; fileName: string; heading: string; texts: PaceBandImageTexts }) {
  const [status, setStatus] = useState("");

  function save() {
    const labels = {
      title: t("calc.paceBand.printTitle"),
      km: t("calc.common.km"),
      finish: t("calc.paceBand.finish"),
      half: t("calc.paceBand.half"),
      footer: t("calc.paceBand.footer"),
    };
    const canvas = document.createElement("canvas");
    canvas.width = PACE_BAND_IMAGE.width;
    canvas.height = PACE_BAND_IMAGE.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setStatus(texts.error);
      return;
    }
    drawPaceBandImage(ctx, paceBandImageRows(scenario, labels), labels, heading);
    canvas.toBlob((blob) => {
      if (!blob) {
        setStatus(texts.error);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(texts.done.replace("{file}", () => fileName));
    }, "image/png");
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={save}>
        {texts.button}
      </Button>
      <p role="status" className="sr-only">
        {status}
      </p>
    </>
  );
}
