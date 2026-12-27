import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { MyWeekView, WeekStatsView } from "@docbook/api-client";
import { IconTile, noteText, weekRange } from "@/components/habits";
import { HomePlanLine } from "@/components/home-plans";
import {
  ChipRow,
  LinkButton,
  Panel,
  ScrollScreen,
  StateView,
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst } from "@/lib/format";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, spacing, type, type Hue, onThemeChange } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const TILES: Array<{
  key: keyof WeekStatsView;
  label: string;
  icon: IconName;
  hue: Hue;
  href: string;
}> = [
  {
    key: "diaryDays",
    label: "Diary days",
    icon: "journal-outline",
    hue: "lavender",
    href: "/diary",
  },
  {
    key: "dosesTaken",
    label: "Doses taken",
    icon: "medical-outline",
    hue: "teal",
    href: "/medicines",
  },
  {
    key: "challengeDays",
    label: "Challenge days",
    icon: "walk-outline",
    hue: "amber",
    href: "/challenges",
  },
  {
    key: "points",
    label: "Care points",
    icon: "sparkles-outline",
    hue: "peach",
    href: "/year",
  },
  {
    key: "tipsRead",
    label: "Tips read",
    icon: "bulb-outline",
    hue: "sky",
    href: "/(app)",
  },
  {
    key: "checkupsDone",
    label: "Check-ups ticked",
    icon: "calendar-outline",
    hue: "mint",
    href: "/checkups",
  },
  {
    key: "visits",
    label: "Visits",
    icon: "medkit-outline",
    hue: "rose",
    href: "/(app)/appointments",
  },
];

/** Plan I4: this week so far or last week, a win and one thing to try next. */
export default function WeekScreen() {
  const [which, setWhich] = useState<"auto" | "this" | "last">("auto");
  const data = useLoad<MyWeekView>(() => api.getMyWeek(which), [which], {
    fallback: "Could not load your week.",
  });
  const d = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Your week", headerTitle: "Your week" }}
      />
      <ChipRow
        options={[
          { value: "this" as const, label: "This week" },
          { value: "last" as const, label: "Last week" },
        ]}
        value={
          which === "auto" ? (d ? (d.current ? "this" : "last") : null) : which
        }
        onChange={setWhich}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            <Text style={[type.footnote, { color: colors.muted }]}>
              {weekRange(d)}
            </Text>
            <NoteCard
              icon="trophy-outline"
              hue="amber"
              label="Your win"
              text={
                d.win
                  ? noteText(d.win)
                  : "A fresh week starts on Monday. Small steps count."
              }
              href={d.win?.href ?? null}
            />
            <NoteCard
              icon="sparkles-outline"
              hue="sky"
              label="Try next week"
              text={noteText(d.next)}
              href={d.next.href}
            />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: spacing.sm,
              }}
            >
              {TILES.map((t) => (
                <StatTile key={t.key} tile={t} d={d} />
              ))}
              <Pressable
                onPress={() => router.push("/(app)")}
                accessibilityRole="button"
                style={({ pressed }) => [
                  tileStyle,
                  pressed && { backgroundColor: colors.greySoft },
                ]}
              >
                <IconTile icon="help-circle-outline" hue="lavender" size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: colors.muted }]}>
                    Weekly quiz
                  </Text>
                  <Text style={[type.headline, { color: colors.ink }]}>
                    {d.stats.quizAnswered ? "Answered" : "Not yet"}
                  </Text>
                </View>
              </Pressable>
            </View>
            {d.nextVisit ? (
              <Panel
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="medkit-outline" hue="rose" />
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: colors.muted }]}>
                    Next visit
                  </Text>
                  <Text
                    style={[type.headline, { color: colors.ink }]}
                  >{`${d.nextVisit.doctor} · ${formatIst(d.nextVisit.at)}`}</Text>
                </View>
                <LinkButton
                  label="Open"
                  onPress={() => router.push(`/visit/${d.nextVisit!.id}`)}
                />
              </Panel>
            ) : null}
            {d.homePlans?.length ? (
              <Panel style={{ gap: spacing.xs }}>
                <Text style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}>Home plans this week</Text>
                {d.homePlans.map((h) => (
                  <HomePlanLine
                    key={h.id}
                    kind={h.kind}
                    title={h.title}
                    subtitle={h.forName}
                    logged={h.logged}
                    days={h.days}
                    onPress={() => router.push(h.kind === "diet" ? "/diet" : "/exercises")}
                  />
                ))}
              </Panel>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

const makeTileStyle = () => ({
  width: "48%" as const,
  flexGrow: 1,
  flexDirection: "row" as const,
  gap: spacing.sm + 2,
  alignItems: "flex-start" as const,
  padding: spacing.md,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.panel,
});
let tileStyle = makeTileStyle();
onThemeChange(() => {
  tileStyle = makeTileStyle();
});

function StatTile({
  tile,
  d,
}: {
  tile: (typeof TILES)[number];
  d: MyWeekView;
}) {
  const v = Number(d.stats[tile.key]);
  const prev = Number(d.last[tile.key]);
  const doses = tile.key === "dosesTaken";
  const shown = doses
    ? `${d.stats.dosesTaken}/${d.stats.dosesPlanned}`
    : String(v);
  const was = doses
    ? `${d.last.dosesTaken}/${d.last.dosesPlanned}`
    : String(prev);
  return (
    <Pressable
      onPress={() => router.push(tile.href as never)}
      accessibilityRole="button"
      accessibilityLabel={`${tile.label} ${shown}${d.current ? `, last week ${was}` : ""}`}
      style={({ pressed }) => [
        tileStyle,
        pressed && { backgroundColor: colors.greySoft },
      ]}
    >
      <IconTile icon={tile.icon} hue={tile.hue} size={34} />
      <View style={{ flex: 1 }}>
        <Text style={[type.caption, { color: colors.muted }]}>
          {tile.label}
        </Text>
        <Text
          style={[
            type.title,
            { color: colors.ink, fontVariant: ["tabular-nums"] },
          ]}
        >
          {shown}
        </Text>
        {d.current ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            {v !== prev ? (
              <Ionicons
                name={v > prev ? "arrow-up" : "arrow-down"}
                size={11}
                color={v > prev ? hues.mint.ink : hues.peach.ink}
              />
            ) : null}
            <Text
              style={[type.caption, { color: colors.muted }]}
            >{`Last week: ${was}`}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function NoteCard({
  icon,
  hue,
  label,
  text,
  href,
}: {
  icon: IconName;
  hue: Hue;
  label: string;
  text: string;
  href: string | null;
}) {
  return (
    <Panel
      style={{
        flexDirection: "row",
        gap: spacing.md,
        alignItems: "flex-start",
      }}
    >
      <IconTile icon={icon} hue={hue} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
        <Text style={[type.headline, { color: colors.ink }]}>{text}</Text>
        {href ? (
          <LinkButton
            label="Open"
            onPress={() => openDocbookHref(href, label)}
          />
        ) : null}
      </View>
    </Panel>
  );
}
