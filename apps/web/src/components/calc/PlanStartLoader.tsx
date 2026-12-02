"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { PlanLength } from "@wydolni/core/plan-start";
import type { PlanStartLabels } from "./PlanStartForm";

// The form loads on demand so the guide page keeps its content-page JS budget.
const PlanStartForm = dynamic(() => import("./PlanStartForm").then((m) => m.PlanStartForm), { ssr: false });

export function PlanStartLoader({ labels, plans, showLabel }: { labels: PlanStartLabels; plans: readonly PlanLength[]; showLabel: string }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <PlanStartForm labels={labels} plans={plans} />
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center self-start rounded-control border border-line-strong bg-surface px-4 text-md font-semibold text-ink">
      {showLabel}
    </button>
  );
}
