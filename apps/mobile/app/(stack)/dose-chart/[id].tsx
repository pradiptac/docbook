import { ScrollView, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  DoseChartRowView,
  DoseChartView,
  DoseFormKind,
  DoseSlotKey,
} from "@docbook/api-client";
import {
  Button,
  Muted,
  Panel,
  ScrollScreen,
  StateView,
  type IconName,
} from "@/components/ui";
import { SavedCopyNote } from "@/components/offline";
import { ReadAloud } from "@/components/read-aloud";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale";
import { useTextScale } from "@/lib/simple-mode";
import { colors, hues, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { webScreenHref } from "@/lib/web-session";

const SLOTS: DoseSlotKey[] = ["morning", "afternoon", "evening", "night"];

const SLOT_META: Record<
  DoseSlotKey,
  {
    icon: IconName;
    hue: Hue;
    key:
      | "engage.dcMorning"
      | "engage.dcAfternoon"
      | "engage.dcEvening"
      | "engage.dcNight";
  }
> = {
  morning: {
    icon: "partly-sunny-outline",
    hue: "amber",
    key: "engage.dcMorning",
  },
  afternoon: { icon: "sunny-outline", hue: "peach", key: "engage.dcAfternoon" },
  evening: {
    icon: "cloudy-night-outline",
    hue: "lavender",
    key: "engage.dcEvening",
  },
  night: { icon: "moon-outline", hue: "sky", key: "engage.dcNight" },
};

/** A calm picture of the medicine's form. Injections show a vial-like beaker, never a needle. */
const FORM_ART: Record<DoseFormKind, { icon: IconName; hue: Hue }> = {
  tablet: { icon: "ellipse", hue: "teal" },
  capsule: { icon: "medical", hue: "lavender" },
  liquid: { icon: "flask-outline", hue: "peach" },
  drops: { icon: "eyedrop-outline", hue: "sky" },
  injection: { icon: "beaker-outline", hue: "mint" },
  inhaler: { icon: "cloud-outline", hue: "sky" },
  cream: { icon: "color-fill-outline", hue: "amber" },
  sachet: { icon: "cube-outline", hue: "rose" },
  other: { icon: "medkit-outline", hue: "teal" },
};

/** Plan H4: the picture dose chart in the app, readable offline and read aloud. */
export default function DoseChartScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useLocale();
  const k = useTextScale();
  const data = useLoad<DoseChartView>(
    () => api.getDoseChart(id, locale),
    [id, locale],
    {
      fallback: "Could not load the dose chart.",
      offlineKey: `dose-chart-${id}-${locale}`,
    },
  );
  const c = data.data;

  const daysText = (r: DoseChartRowView) =>
    r.days
      ? t("engage.dcDays", { count: r.days })
      : r.whenNeeded
        ? null
        : t("engage.dcOngoing");
  const whenText = (r: DoseChartRowView) =>
    r.whenNeeded
      ? t("engage.dcWhenNeeded")
      : r.weekly
        ? t("engage.dcWeekly")
        : (r.unread ??
          SLOTS.filter((s) => r.amounts[s])
            .map((s) => `${t(SLOT_META[s].key)} ${r.amounts[s]}`)
            .join(", "));
  const spoken = c
    ? [
        t("engage.dcTitle"),
        ...c.rows.map(
          (r) =>
            [r.name, whenText(r), r.timingText, daysText(r), r.instructions]
              .filter(Boolean)
              .join(". ") + ".",
        ),
      ]
    : [];

  return (
    <ScrollScreen refreshControl={undefined}>
      <Stack.Screen
        options={{
          title: t("engage.dcTitle"),
          headerTitle: t("engage.dcTitle"),
        }}
      />
      <SavedCopyNote savedAt={data.savedAt} />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {c ? (
          <>
            <View style={{ gap: 2 }}>
              <Text
                style={{
                  color: colors.ink,
                  fontSize: Math.round(20 * k),
                  fontWeight: "700",
                }}
              >
                {c.patientName}
              </Text>
              <Muted>
                {t("engage.dcFrom", {
                  doctor: c.doctorName,
                  date: formatIstDate(c.visitDate),
                })}
                {c.rxNumber ? ` · ${c.rxNumber}` : ""}
              </Muted>
            </View>
            <ReadAloud text={spoken} lang={locale} label={t("engage.raMeds")} />

            {c.rows.map((r, i) => {
              const art = FORM_ART[r.form] ?? FORM_ART.other;
              const days = daysText(r);
              const plain = r.whenNeeded || r.weekly || r.unread;
              return (
                <Panel key={`${r.name}-${i}`} style={{ gap: 10 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: 12,
                      alignItems: "flex-start",
                    }}
                  >
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 16,
                        backgroundColor: hues[art.hue].soft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons
                        name={art.icon}
                        size={26}
                        color={hues[art.hue].ink}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text
                        style={{
                          color: colors.ink,
                          fontSize: Math.round(17 * k),
                          fontWeight: "700",
                        }}
                      >
                        {r.name}
                      </Text>
                      {r.strength || (r.generic && r.generic !== r.name) ? (
                        <Muted>
                          {[
                            r.strength,
                            r.generic && r.generic !== r.name
                              ? r.generic
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Muted>
                      ) : null}
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 6,
                        }}
                      >
                        {r.timingText ? (
                          <Tag hue="teal" text={r.timingText} k={k} />
                        ) : null}
                        {days ? <Tag hue="lavender" text={days} k={k} /> : null}
                      </View>
                    </View>
                  </View>
                  {plain ? (
                    <View
                      style={{
                        backgroundColor: hues.amber.soft,
                        borderRadius: 12,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                      }}
                    >
                      <Text
                        style={{
                          color: hues.amber.ink,
                          fontWeight: "600",
                          fontSize: Math.round(15 * k),
                        }}
                      >
                        {whenText(r)}
                      </Text>
                    </View>
                  ) : (
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {SLOTS.map((s) => {
                        const m = SLOT_META[s];
                        const amt = r.amounts[s];
                        return (
                          <View
                            key={s}
                            accessibilityLabel={`${t(m.key)}: ${amt ?? "–"}`}
                            style={{
                              flex: 1,
                              alignItems: "center",
                              gap: 3,
                              paddingVertical: 8,
                              borderRadius: 12,
                              backgroundColor: amt
                                ? hues[m.hue].soft
                                : "transparent",
                              borderWidth: amt ? 0 : 1,
                              borderStyle: amt ? "solid" : "dashed",
                              borderColor: colors.border,
                            }}
                          >
                            <Ionicons
                              name={m.icon}
                              size={18}
                              color={amt ? hues[m.hue].ink : colors.muted}
                            />
                            <Text
                              style={{
                                fontSize: Math.round(11 * k),
                                color: amt ? hues[m.hue].ink : colors.muted,
                              }}
                              numberOfLines={1}
                            >
                              {t(m.key)}
                            </Text>
                            <Text
                              style={{
                                fontSize: Math.round(16 * k),
                                fontWeight: "700",
                                color: amt ? hues[m.hue].ink : colors.muted,
                              }}
                            >
                              {amt ?? "–"}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                  {r.instructions ? <Muted>{r.instructions}</Muted> : null}
                </Panel>
              );
            })}

            <TickGrid
              chart={c}
              k={k}
              tick={t("engage.dcTick")}
              slotLabel={(s) => t(SLOT_META[s].key)}
            />

            <Button
              variant="ghost"
              label={t("engage.dcPrint")}
              onPress={() =>
                router.push(
                  webScreenHref(
                    `/dose-chart/${id}`,
                    t("engage.dcTitle"),
                  ) as never,
                )
              }
            />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function Tag({ hue, text, k }: { hue: Hue; text: string; k: number }) {
  return (
    <View
      style={{
        backgroundColor: hues[hue].soft,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 3,
      }}
    >
      <Text
        style={{
          color: hues[hue].ink,
          fontSize: Math.round(13 * k),
          fontWeight: "600",
        }}
      >
        {text}
      </Text>
    </View>
  );
}

/** The tick-box grid, each row ending at its course's last day. Scrolls sideways on small phones. */
function TickGrid({
  chart,
  k,
  tick,
  slotLabel,
}: {
  chart: DoseChartView;
  k: number;
  tick: string;
  slotLabel: (s: DoseSlotKey) => string;
}) {
  const rows = chart.rows.flatMap((r) =>
    r.whenNeeded || r.weekly || r.unread
      ? []
      : SLOTS.filter((s) => r.amounts[s]).map((s) => ({ r, s })),
  );
  if (!rows.length) return null;
  const days = Array.from({ length: chart.gridDays }, (_, d) => d);
  const cell = 30;
  return (
    <View style={{ gap: 6 }}>
      <Muted>{tick}</Muted>
      <Panel style={{ padding: 0, overflow: "hidden" }}>
        <View style={{ flexDirection: "row" }}>
          <View>
            <View
              style={{
                height: cell,
                borderBottomWidth: 1,
                borderColor: colors.border,
              }}
            />
            {rows.map(({ r, s }, i) => (
              <View
                key={`${r.name}-${s}-${i}`}
                accessibilityLabel={`${r.name}, ${slotLabel(s)}`}
                style={{
                  height: cell + 4,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 8,
                  borderBottomWidth: i === rows.length - 1 ? 0 : 1,
                  borderColor: colors.border,
                  maxWidth: 150,
                }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    backgroundColor: hues[SLOT_META[s].hue].soft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={SLOT_META[s].icon}
                    size={13}
                    color={hues[SLOT_META[s].hue].ink}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    flexShrink: 1,
                    color: colors.ink,
                    fontSize: Math.round(13 * k),
                    fontWeight: "600",
                  }}
                >
                  {r.name}
                </Text>
              </View>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <View
                style={{
                  flexDirection: "row",
                  height: cell,
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                }}
              >
                {days.map((d) => (
                  <Text
                    key={d}
                    style={{
                      width: cell,
                      textAlign: "center",
                      textAlignVertical: "center",
                      lineHeight: cell,
                      color: colors.muted,
                      fontSize: 12,
                    }}
                  >
                    {d + 1}
                  </Text>
                ))}
              </View>
              {rows.map(({ r, s }, i) => (
                <View
                  key={`${r.name}-${s}-${i}`}
                  style={{
                    flexDirection: "row",
                    height: cell + 4,
                    alignItems: "center",
                    borderBottomWidth: i === rows.length - 1 ? 0 : 1,
                    borderColor: colors.border,
                  }}
                >
                  {days.map((d) => (
                    <View key={d} style={{ width: cell, alignItems: "center" }}>
                      {r.days == null || d < r.days ? (
                        <View
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: 4,
                            borderWidth: 2,
                            borderColor: colors.border,
                          }}
                        />
                      ) : (
                        <Text style={{ color: colors.border }}>·</Text>
                      )}
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </Panel>
    </View>
  );
}
