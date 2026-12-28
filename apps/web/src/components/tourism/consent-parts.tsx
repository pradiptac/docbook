import { Building2, Stethoscope } from "lucide-react";
import type { TourismConsentState } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { Badge } from "@/components/ui/badge";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

type T = (key: MessageKey, params?: Record<string, string | number>) => string;

const TONE = { active: "success", on_hold: "warning", ended: "muted", stopped: "muted" } as const;

export function ConsentStateBadge({ state, t }: { state: TourismConsentState; t: T }) {
  return <Badge tone={TONE[state]}>{t(`tourism.consent.state.${state}`)}</Badge>;
}

export function RecipientIcon({ kind }: { kind: "doctor" | "clinic" }) {
  const Icon = kind === "clinic" ? Building2 : Stethoscope;
  return (
    <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[kind === "clinic" ? "lavender" : "teal"])}>
      <Icon className="size-4.5" aria-hidden />
    </span>
  );
}
