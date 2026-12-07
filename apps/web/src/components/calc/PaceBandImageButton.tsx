"use client";

import { useState } from "react";
import type { PaceScenario } from "@wydolni/core/calculators";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";
import { Button } from "@/components/ui/Button";

/** "Download as image": renders the plan scenario to a canvas PNG sized for a phone lock screen. Works offline, no dependency. */
export interface PaceBandImageTexts {
  button: string;
  /** with a `{file}` placeholder */
  done: string;
  error: string;
}

export function PaceBandImageButton({ scenario, fileName, heading, texts }: { scenario: PaceScenario; fileName: string; heading: string; texts: PaceBandImageTexts }) {
  const [status, setStatus] = useState("");

  async function save() {
    // The drawing code and the download helper are only needed on click: load them lazily to keep the tool page bundle small.
    const [{ PACE_BAND_IMAGE, drawPaceBandImage, paceBandImageRows }, { downloadBlob }] = await Promise.all([import("./paceBandImage"), import("@/lib/download")]);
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
      downloadBlob(blob, fileName);
      setStatus(texts.done.replace("{file}", () => fileName));
    }, "image/png");
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => void save()}>
        {texts.button}
      </Button>
      <p role="status" className="sr-only">
        {status}
      </p>
    </>
  );
}
