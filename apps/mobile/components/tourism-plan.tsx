import { Text, View } from "react-native";
import type { TourismPlanEntry, TourismPlanMoment } from "@docbook/api-client";
import { BookingPill, Box, Line, useType } from "@/components/tourism";
import { IconTile, Pill } from "@/components/ui";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { PLAN_LOOK, planDay, planTime, zoneName } from "@/lib/tourism";

const TONE = {
  PLANNED: "grey",
  CONFIRMED: "mint",
  DONE: "lavender",
  CANCELLED: "rose",
} as const;

/** Days in order; each entry on the day and clocks of the place where it starts. */
export function PlanList({ entries }: { entries: TourismPlanEntry[] }) {
  const type = useType();
  const days: { day: string; entries: TourismPlanEntry[] }[] = [];
  for (const e of entries) {
    const d = e.start.local.slice(0, 10);
    const last = days[days.length - 1];
    // Going east to west can put a later moment on an earlier date: that is a new group, in the order it happens.
    if (last?.day === d) last.entries.push(e);
    else days.push({ day: d, entries: [e] });
  }
  return (
    <>
      {days.map((d, i) => (
        <View key={`${d.day}-${i}`} style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={type.strong}>
            {planDay(d.day)}
          </Text>
          {d.entries.map((e) => (
            <Entry key={e.id} e={e} />
          ))}
        </View>
      ))}
    </>
  );
}

const moment = (m: TourismPlanMoment, day: boolean, zone: boolean) =>
  `${day ? `${planDay(m.local)}, ` : ""}${planTime(m.local)}${zone ? ` (${zoneName(m)})` : ""}`;

function Entry({ e }: { e: TourismPlanEntry }) {
  const t = useT();
  const type = useType();
  const { icon, hue } = PLAN_LOOK[e.type];
  // The zone is named once when both ends are on the same clocks.
  const sameZone = e.end !== null && zoneName(e.start) === zoneName(e.end);
  const end = e.end
    ? ` - ${moment(e.end, e.end.local.slice(0, 10) !== e.start.local.slice(0, 10), true)}`
    : "";
  return (
    <Box>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <IconTile icon={icon} tone={hue} size={38} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={[
              type.strong,
              e.status === "CANCELLED" && {
                textDecorationLine: "line-through",
              },
            ]}
          >
            {e.title ?? t(`tourism.plan.type.${e.type}`)}
          </Text>
          <Text
            style={[type.body, { color: colors.muted }]}
          >{`${moment(e.start, false, !sameZone)}${end}`}</Text>
          {e.status || e.booking || e.source === "booking" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {e.status ? (
                <Pill
                  tone={TONE[e.status]}
                  label={t(`tourism.plan.status.${e.status}`)}
                />
              ) : null}
              {e.booking ? <BookingPill booking={e.booking} /> : null}
              {e.source === "booking" ? (
                <Pill label={t("tourism.plan.live")} />
              ) : null}
            </View>
          ) : null}
          {e.place ? (
            <Line icon="location-outline" hue="rose">
              {e.place}
            </Line>
          ) : null}
          {e.service ? (
            <Line icon="briefcase-outline" hue="amber">
              {[
                e.service.name ?? t(`tourism.partner.type.${e.service.type}`),
                e.service.active
                  ? e.service.progress
                    ? t(`tourism.partner.progress.${e.service.progress}`)
                    : null
                  : t("tourism.plan.serviceGone"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Line>
          ) : null}
          {e.note ? (
            <Line icon="create-outline" hue="peach">
              {e.note}
            </Line>
          ) : null}
          {e.overlaps ? (
            <Line icon="alarm-outline" hue="amber">
              {t("tourism.plan.overlap")}
            </Line>
          ) : null}
        </View>
      </View>
    </Box>
  );
}
