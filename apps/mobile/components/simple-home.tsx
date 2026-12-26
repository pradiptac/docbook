import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SimpleHomeView } from "@docbook/api-client";
import { LinkButton, type IconName } from "@/components/ui";
import { SavedCopyNote } from "@/components/offline";
import { CheckinCard } from "@/components/older-care";
import { api } from "@/lib/api";
import { formatIst, minuteLabel } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { useSession } from "@/lib/session";
import { useSimpleMode } from "@/lib/simple-mode";
import { colors, hues, spacing, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Big = {
  icon: IconName;
  hue: Hue;
  label: string;
  hint: string;
  muted?: boolean;
  onPress: () => void;
};

const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return minuteLabel((h ?? 0) * 60 + (m ?? 0));
};

/** Plan H4: the Simple mode home, four big buttons, the same as on the web. */
export function SimpleHome() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { me } = useSession();
  const { setOn } = useSimpleMode();
  const data = useLoad<SimpleHomeView>(() => api.getSimpleHome(), [], {
    offlineKey: "simple-home",
  });
  const h = data.data;
  const first = (me?.user.name ?? "").trim().split(/\s+/)[0] ?? "";

  const medsHint = !h
    ? ""
    : h.doses.total === 0
      ? t("engage.sMedsNone")
      : h.doses.left === 0
        ? t("engage.sMedsDone")
        : `${t("engage.sMedsLeft", { count: h.doses.left })}${h.doses.nextTime ? `, ${t("engage.sMedsNext", { time: clock(h.doses.nextTime) })}` : ""}`;

  const buttons: Big[] = [
    {
      icon: "search-outline",
      hue: "teal",
      label: t("engage.sBook"),
      hint: t("engage.sBookHint"),
      onPress: () => router.push("/(app)/search"),
    },
    {
      icon: "medkit-outline",
      hue: "peach",
      label: t("engage.sMeds"),
      hint: medsHint,
      onPress: () => router.push("/medicines"),
    },
    h?.nextVisit
      ? {
          icon: "calendar-outline",
          hue: "sky",
          label: t("engage.sNext"),
          hint: [
            h.nextVisit.doctorName,
            formatIst(h.nextVisit.startsAt),
            h.nextVisit.forName,
          ]
            .filter(Boolean)
            .join(" · "),
          onPress: () => router.push(`/visit/${h.nextVisit!.id}`),
        }
      : {
          icon: "calendar-outline",
          hue: "sky",
          label: t("engage.sNext"),
          hint: t("engage.sNextNone"),
          muted: true,
          onPress: () => router.push("/(app)/appointments"),
        },
    h?.call
      ? {
          icon: "call-outline",
          hue: "mint",
          label: t("engage.sCall"),
          hint: `${h.call.place} · ${h.call.phone}`,
          onPress: () =>
            void Linking.openURL(`tel:${h.call!.phone.replace(/[^\d+]/g, "")}`),
        }
      : {
          icon: "call-outline",
          hue: "mint",
          label: t("engage.sCall"),
          hint: t("engage.sCallNone"),
          muted: true,
          onPress: () => router.push("/(app)/appointments"),
        },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: spacing.screen,
        paddingTop: insets.top + spacing.lg,
        gap: 14,
        paddingBottom: spacing.xxl,
      }}
      refreshControl={
        <RefreshControl
          refreshing={data.refreshing}
          onRefresh={() => void data.reload()}
          tintColor={colors.primary}
        />
      }
    >
      <View style={{ gap: 4 }}>
        <Text
          accessibilityRole="header"
          style={{ color: colors.ink, fontSize: 32, fontWeight: "700" }}
        >
          {first ? t("engage.sHello", { name: first }) : t("engage.sAsk")}
        </Text>
        {first ? (
          <Text style={{ color: colors.muted, fontSize: 19 }}>
            {t("engage.sAsk")}
          </Text>
        ) : null}
      </View>
      <SavedCopyNote savedAt={data.savedAt} daily />
      <CheckinCard big />
      {buttons.map((b) => (
        <Pressable
          key={b.label}
          onPress={b.onPress}
          accessibilityRole="button"
          accessibilityLabel={`${b.label}. ${b.hint}`}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            minHeight: 96,
            padding: 18,
            borderRadius: 22,
            backgroundColor: colors.panel,
            borderWidth: 2,
            borderColor: pressed ? hues[b.hue].ink : colors.border,
          })}
        >
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 18,
              backgroundColor: hues[b.hue].soft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={b.icon} size={30} color={hues[b.hue].ink} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}
            >
              {b.label}
            </Text>
            {b.hint ? (
              <Text
                style={{
                  color: b.muted ? colors.muted : colors.ink,
                  fontSize: 17,
                  lineHeight: 23,
                }}
              >
                {b.hint}
              </Text>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.muted} />
        </Pressable>
      ))}
      <View style={{ alignItems: "center", paddingTop: 4 }}>
        <LinkButton
          label={t("engage.sTurnOff")}
          onPress={() => void setOn(false).catch(() => null)}
        />
      </View>
    </ScrollView>
  );
}
