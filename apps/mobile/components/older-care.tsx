import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type {
  CheckinView,
  OlderCallOutcome,
  OlderFlagKey,
  OlderPatientRow,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { Button, ErrorText, Panel, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";

/** Plan M4: small pieces shared by the check-in, falls and older-patient screens. */

export const FLAG_STYLE: Record<OlderFlagKey, { hue: Hue; icon: IconName }> = {
  fallSerious: { hue: "rose", icon: "walk-outline" },
  fall: { hue: "peach", icon: "walk-outline" },
  risk: { hue: "amber", icon: "speedometer-outline" },
  unwell: { hue: "lavender", icon: "heart-half-outline" },
  missed: { hue: "sky", icon: "calendar-outline" },
  riskDue: { hue: "teal", icon: "time-outline" },
};

export const OUTCOME_STYLE: Record<
  OlderCallOutcome,
  { hue: Hue; icon: IconName }
> = {
  fine: { hue: "mint", icon: "checkmark-circle-outline" },
  needs_visit: { hue: "amber", icon: "medkit-outline" },
  booked: { hue: "sky", icon: "calendar-outline" },
  no_answer: { hue: "rose", icon: "call-outline" },
  message: { hue: "lavender", icon: "chatbubble-ellipses-outline" },
};

/** "26/12/2026" from "2026-12-26". */
export function dmy(day: string) {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

/** The day `n` days before `day` (both yyyy-mm-dd). */
export function daysBefore(day: string, n: number) {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - n);
  return t.toISOString().slice(0, 10);
}

/** A figure with its icon beside it; two to a row. */
export function Stat({
  icon,
  hue,
  label,
  value,
}: {
  icon: IconName;
  hue: Hue;
  label: string;
  /** Leave out when the label already says the figure. */
  value?: string | number;
}) {
  return (
    <Panel
      style={{
        flexBasis: "47%",
        // On a small phone each figure gets its own row rather than breaking in two.
        minWidth: 140,
        flexGrow: 1,
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "center",
        padding: spacing.md,
      }}
    >
      <IconTile icon={icon} hue={hue} size={36} />
      <View style={{ flex: 1 }}>
        {value != null ? (
          <>
            <Text style={[type.title, { color: hues[hue].ink }]}>{value}</Text>
            <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
          </>
        ) : (
          <Text style={[type.headline, { color: hues[hue].ink }]}>{label}</Text>
        )}
      </View>
    </Panel>
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {children}
    </View>
  );
}

/** Reasons to look at someone, as coloured tags. */
export function FlagTags({ flags }: { flags: OlderPatientRow["flags"] }) {
  return (
    <TagRow>
      {flags.map((f) => {
        const S = FLAG_STYLE[f.key];
        return <Tag key={f.key} label={f.text} hue={S.hue} icon={S.icon} />;
      })}
    </TagRow>
  );
}

/** "Called 26/12/2026 by Dr Rao · note", or "Not called yet". */
export function LastCall({ row }: { row: OlderPatientRow }) {
  const c = row.lastCall;
  if (!c)
    return (
      <Text style={[type.caption, { color: colors.muted }]}>
        Not called yet
      </Text>
    );
  const S = OUTCOME_STYLE[c.outcome];
  return (
    <View style={{ gap: 4 }}>
      <TagRow>
        <Tag label={c.outcomeLabel} hue={S.hue} icon={S.icon} />
      </TagRow>
      <Text style={[type.caption, { color: colors.muted }]}>
        Called {c.dayLabel} by {c.byName}
        {c.note ? ` · “${c.note}”` : ""}
      </Text>
    </View>
  );
}

/**
 * Home card for the daily check-in: one tap for "I'm okay" when it is due,
 * a calm tick once done. Shows nothing when the check-in is not turned on.
 */
export function CheckinCard({ big }: { big?: boolean }) {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<CheckinView>(() => api.getMyCheckin(), [], {
    fallback: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = data.data;
  if (!v?.setup?.active) return null;
  const done = v.todayCheckin;
  async function okay() {
    setBusy(true);
    setError(null);
    try {
      data.setData(await api.dailyCheckIn({ status: "ok" }));
    } catch (e) {
      setError(handle(e, "Could not check in. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel style={{ gap: spacing.sm, padding: big ? 18 : undefined }}>
      <Pressable
        onPress={() => router.push("/daily-checkin")}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile
          icon={done ? "checkmark-circle-outline" : "hand-left-outline"}
          hue={done ? (done.status === "ok" ? "mint" : "amber") : "teal"}
          size={big ? 56 : 40}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={[big ? type.title : type.headline, { color: colors.ink }]}
          >
            {done ? t("engage.imokHomeDone") : t("engage.imokTitle")}
          </Text>
          <Text style={[type.footnote, { color: colors.muted }]}>
            {done
              ? done.status === "ok"
                ? t("engage.imokDoneOk", { time: done.timeLabel })
                : t("engage.imokDoneUnwell")
              : t("engage.imokHomeDue")}
          </Text>
        </View>
      </Pressable>
      {!done ? (
        <Button
          label={t("engage.imokOk")}
          loading={busy}
          onPress={() => void okay()}
        />
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}
