"use client";

import { BellOff, KeyRound, MapPin, MessagesSquare, Plane, ReceiptText, ScrollText, Share2, Stethoscope, Users, type LucideIcon } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

type Item = [LucideIcon, Hue, MessageKey];

/* What eraseAccount and eraseTourismData in business-logic do. Change them together. */
const REMOVED: Item[] = [
  [KeyRound, "rose", "privacyPage.removed1"],
  [Users, "peach", "privacyPage.removed2"],
  [MapPin, "amber", "privacyPage.removed3"],
  [Share2, "lavender", "privacyPage.removed4"],
  [BellOff, "sky", "privacyPage.removed5"],
  [Plane, "teal", "privacyPage.removed6"],
];
const KEPT: Item[] = [
  [Stethoscope, "teal", "privacyPage.kept1"],
  [ReceiptText, "mint", "privacyPage.kept2"],
  [MessagesSquare, "sky", "privacyPage.kept3"],
  [ScrollText, "lavender", "privacyPage.kept4"],
];

/** Exactly what an erasure removes and what it leaves. */
export function ErasureLists() {
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(
        [
          ["privacyPage.removed", REMOVED],
          ["privacyPage.kept", KEPT],
        ] as const
      ).map(([title, items]) => (
        <div key={title} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t(title)}</h3>
          <ul className="flex flex-col gap-2">
            {items.map(([Icon, hue, text]) => (
              <li key={text} className="flex items-start gap-2.5 text-sm">
                <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-lg", HUE_TILE[hue])}>
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <span className="pt-1 leading-snug">{t(text)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
