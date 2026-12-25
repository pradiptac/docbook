"use client";

import { useEffect } from "react";
import { applySimpleMode } from "@/lib/text-size";

/** Keeps the pre-paint Simple mode flag in step with the account (e.g. after a caregiver switched it). */
export function SimpleModeSync({ on }: { on: boolean }) {
  useEffect(() => {
    if ((document.documentElement.dataset.simple === "1") !== on)
      applySimpleMode(on);
  }, [on]);
  return null;
}
