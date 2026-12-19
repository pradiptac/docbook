import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { AppointmentDto } from "@docbook/api-client";
import { Button, ListRow, Notice, Pill, RowGroup, StateView, statusTone, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst, statusLabel } from "@/lib/format";
import { isAwaitingPayment } from "@/lib/payments";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { useT } from "@/lib/i18n/locale";
import { WORKSPACE_HOME, useWorkspace } from "@/lib/workspace";

const UPCOMING = new Set(["HELD", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"]);

const SHORTCUTS: Array<{ label: string; icon: IconName; href: string }> = [
  { label: "Medicines", icon: "medkit-outline", href: "/medicines" },
  { label: "Health record", icon: "folder-open-outline", href: "/health" },
  { label: "Prescriptions", icon: "document-text-outline", href: "/prescriptions" },
  { label: "Vaccines", icon: "shield-checkmark-outline", href: "/vaccines" },
  { label: "Family", icon: "people-outline", href: "/family" },
  { label: "Invoices", icon: "receipt-outline", href: "/invoices" },
];

export default function HomeScreen() {
  const { me } = useSession();
  const t = useT();
  const { workspace } = useWorkspace();
  const insets = useSafeAreaInsets();
  const visits = useLoad(() => api.listMyAppointments(), [], {
    fallback: "Could not load your visits.",
    enabled: workspace === "patient",
  });

  if (workspace !== "patient") return <Redirect href={WORKSPACE_HOME[workspace]} />;

  const now = Date.now();
  const upcoming = (visits.data ?? [])
    .filter((a) => UPCOMING.has(a.status) && new Date(a.endsAt).getTime() > now - 3_600_000)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];
  const firstName = me?.user.name?.trim().split(/\s+/)[0] ?? "there";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={visits.refreshing} onRefresh={() => void visits.reload()} />}
    >
      <View style={{ gap: 2 }}>
        <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13, letterSpacing: 1 }}>DOCBOOK</Text>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 26 }}>Hello, {firstName}</Text>
        <Text style={{ color: colors.muted, fontSize: 15 }}>Take care of yourself and your family.</Text>
      </View>

      <Pressable
        onPress={() => router.push("/(app)/search")}
        accessibilityRole="search"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: colors.panel,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 14,
          paddingHorizontal: 14,
          minHeight: 50,
        }}
      >
        <Ionicons name="search" size={18} color={colors.muted} />
        <Text style={{ color: colors.muted, fontSize: 15 }}>Find a doctor or speciality</Text>
      </Pressable>

      <Pressable
        onPress={() => router.push("/consult")}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          backgroundColor: pressed ? colors.primarySoft : colors.mint,
          borderWidth: 1,
          borderColor: colors.primarySoft,
          borderRadius: 16,
          padding: 14,
        })}
      >
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="chatbubbles" size={20} color="#fff" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>{t("consult.consultNow")}</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{t("consult.tilesTitle")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.primary} />
      </Pressable>

      <StateView loading={visits.loading} error={visits.error} onRetry={() => void visits.reload()}>
        {next ? <NextVisit visit={next} more={upcoming.length - 1} /> : (
          <Notice icon="calendar-outline">No upcoming visits. Book one whenever you need care.</Notice>
        )}
      </StateView>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {SHORTCUTS.map((s) => (
          <Pressable
            key={s.href}
            onPress={() => router.push(s.href)}
            accessibilityRole="button"
            style={({ pressed }) => ({
              width: "31%",
              flexGrow: 1,
              backgroundColor: pressed ? colors.primarySoft : colors.panel,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: "center",
              gap: 6,
            })}
          >
            <Ionicons name={s.icon} size={22} color={colors.primary} />
            <Text style={{ color: colors.ink, fontSize: 13, fontWeight: "600" }}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <RowGroup title="After your visit">
        <ListRow icon="chatbubbles-outline" title={t("consult.myConsults")} onPress={() => router.push("/consults")} />
        <ListRow icon="star-outline" title="Rate your visits" subtitle="Help others choose the right doctor" onPress={() => router.push("/reviews")} />
        <ListRow icon="time-outline" title="Waitlist" subtitle="Get told when an earlier slot opens" onPress={() => router.push("/waitlist")} />
      </RowGroup>
    </ScrollView>
  );
}

function NextVisit({ visit, more }: { visit: AppointmentDto; more: number }) {
  const awaiting = isAwaitingPayment(visit);
  return (
    <Pressable
      onPress={() => router.push(`/visit/${visit.id}`)}
      accessibilityRole="button"
      style={{ backgroundColor: colors.primary, borderRadius: 18, padding: 16, gap: 8 }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ color: "#d8f3ef", fontWeight: "700", fontSize: 12, letterSpacing: 0.6 }}>NEXT VISIT</Text>
        <Pill label={statusLabel(visit.status)} tone={awaiting ? "amber" : statusTone(visit.status) === "teal" ? "mint" : statusTone(visit.status)} />
      </View>
      <Text style={{ color: "#fff", fontSize: 19, fontWeight: "700" }}>{visit.doctor?.displayName ?? "Your doctor"}</Text>
      <Text style={{ color: "#e6fffb", fontSize: 15 }}>
        {formatIst(visit.startsAt)}
        {visit.modality === "TELEMEDICINE" ? " · Video visit" : ""}
      </Text>
      {visit.familyMember?.fullName ? (
        <Text style={{ color: "#e6fffb", fontSize: 13 }}>For {visit.familyMember.fullName}</Text>
      ) : null}
      <View style={{ marginTop: 4 }}>
        <Button label={awaiting ? "Finish payment" : "View details"} variant="ghost" compact onPress={() => router.push(`/visit/${visit.id}`)} />
      </View>
      {more > 0 ? (
        <Text style={{ color: "#d8f3ef", fontSize: 13 }}>
          +{more} more upcoming visit{more === 1 ? "" : "s"}
        </Text>
      ) : null}
    </Pressable>
  );
}
