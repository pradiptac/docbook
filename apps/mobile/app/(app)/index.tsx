import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { AppointmentDto } from "@docbook/api-client";
import { Button, ListRow, Notice, Pill, RowGroup, StateView, statusTone } from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatCalendarDate, formatIstTime, istIsoDate, istYmdOf, statusLabel } from "@/lib/format";
import { isAwaitingPayment } from "@/lib/payments";
import { colors, hues, radius, spacing, type, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { useT } from "@/lib/i18n/locale";
import { GuestHome } from "@/components/guest-home";
import { SimpleHome } from "@/components/simple-home";
import { CheckinCard } from "@/components/older-care";
import { QuitCard } from "@/components/quit";
import { BreatheCard } from "@/components/breathe";
import { MindCard } from "@/components/mind";
import { SugarCard } from "@/components/sugar";
import { JointsCard } from "@/components/joints";
import { DailyTipCard, MomentsCard, WeekCard } from "@/components/habits";
import { useSimpleMode } from "@/lib/simple-mode";
import { useSession } from "@/lib/session";
import { WORKSPACE_HOME, useWorkspace } from "@/lib/workspace";

const UPCOMING = new Set(["HELD", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"]);

/** Quick ways into search, in plain words, each with its own colour. */
const QUICK: Array<{ label: string; q: string; icon: keyof typeof Ionicons.glyphMap; hue: Hue }> = [
  { label: "Fever and cold", q: "general physician", icon: "thermometer-outline", hue: "teal" },
  { label: "Child health", q: "paediatrics", icon: "happy-outline", hue: "sky" },
  { label: "Teeth", q: "dentist", icon: "medical-outline", hue: "lavender" },
  { label: "Skin", q: "dermatology", icon: "sparkles-outline", hue: "peach" },
  { label: "Women's health", q: "gynaecology", icon: "female-outline", hue: "rose" },
  { label: "Bones", q: "orthopaedics", icon: "body-outline", hue: "amber" },
];

type FollowUp = { id: string; dueDate: string; note: string | null; doctor?: { slug?: string; name?: string } };

/**
 * Patient home. Order follows what matters today: the next visit (with the
 * live queue on the day), follow-ups the doctor asked for, a quick consult,
 * then the health tools that keep working after a visit.
 */
export default function HomeScreen() {
  const t = useT();
  const { workspace } = useWorkspace();
  const insets = useSafeAreaInsets();
  const { me } = useSession();
  const simple = useSimpleMode();
  const enabled = workspace === "patient" && !!me && !simple.on;
  const visits = useLoad(() => api.listMyAppointments(), [], {
    fallback: "Could not load your visits.",
    enabled,
    offlineKey: "my-visits",
  });
  const followUps = useLoad(
    () => api.listFollowUps().then((r) => r.followUps as FollowUp[]).catch(() => [] as FollowUp[]),
    [],
    { enabled },
  );
  if (!me) return <GuestHome />;
  if (workspace !== "patient") return <Redirect href={WORKSPACE_HOME[workspace]} />;
  if (simple.on) return <SimpleHome />;
  const now = Date.now();
  const upcoming = (visits.data ?? [])
    .filter((a) => UPCOMING.has(a.status) && new Date(a.endsAt).getTime() > now - 3_600_000)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];
  const due = (followUps.data ?? []).slice(0, 2);
  const reload = () => {
    void visits.reload();
    void followUps.reload();
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: spacing.screen,
        paddingTop: insets.top + spacing.lg,
        gap: spacing.lg,
        paddingBottom: spacing.xxl + spacing.sm,
      }}
      refreshControl={<RefreshControl refreshing={visits.refreshing} onRefresh={reload} tintColor={colors.primary} />}
    >
      <View style={{ gap: spacing.xs }}>
        <Text style={[type.footnote, { color: colors.muted }]}>{formatCalendarDate(istIsoDate())}</Text>
        <Text accessibilityRole="header" style={[type.largeTitle, { color: colors.ink }]}>
          Your care
        </Text>
      </View>

      <Pressable
        onPress={() => router.push("/(app)/search")}
        accessibilityRole="search"
        accessibilityLabel="Find a doctor or speciality"
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm + 2,
          backgroundColor: colors.panel,
          borderWidth: 1,
          borderColor: pressed ? colors.primary : colors.border,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md + 2,
          minHeight: 48,
        })}
      >
        <Ionicons name="search" size={18} color={colors.muted} />
        <Text style={[type.subhead, { color: colors.muted }]}>Find a doctor or speciality</Text>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {QUICK.map((n) => (
          <Pressable
            key={n.label}
            onPress={() => router.push({ pathname: "/(app)/search", params: { q: n.q } })}
            accessibilityRole="button"
            accessibilityLabel={`Find a doctor for ${n.label}`}
            style={({ pressed }) => ({
              width: 92,
              alignItems: "center",
              gap: spacing.xs + 2,
              paddingVertical: spacing.md,
              borderRadius: radius.md,
              backgroundColor: pressed ? hues[n.hue].soft : colors.panel,
              borderWidth: 1,
              borderColor: colors.border,
            })}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: hues[n.hue].soft, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={n.icon} size={20} color={hues[n.hue].ink} />
            </View>
            <Text style={[type.caption, { color: colors.ink, textAlign: "center" }]} numberOfLines={2}>
              {n.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <StateView loading={visits.loading} error={visits.error} onRetry={() => void visits.reload()}>
        {next ? (
          <NextVisit visit={next} more={upcoming.length - 1} />
        ) : (
          <Notice icon="calendar-outline">No upcoming visits. Book one whenever you need care.</Notice>
        )}
      </StateView>

      {due.map((f) => (
        <FollowUpCard key={f.id} followUp={f} />
      ))}

      <CheckinCard />
      <QuitCard />
      <BreatheCard />
      <MindCard />
      <SugarCard />
      <JointsCard />
      <WeekCard />
      <MomentsCard />
      <DailyTipCard />

      <Pressable
        onPress={() => router.push("/consult")}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          backgroundColor: pressed ? colors.mint : colors.panel,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
        })}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: hues.lavender.soft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="videocam-outline" size={22} color={hues.lavender.ink} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{t("consult.consultNow")}</Text>
          <Text style={[type.footnote, { color: colors.muted }]}>{t("consult.tilesTitle")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>

      <RowGroup title="Your health">
        <ListRow icon="medkit-outline" title="Medicines" subtitle="Today's doses and your log" onPress={() => router.push("/medicines")} />
        <ListRow icon="document-text-outline" title="Prescriptions" onPress={() => router.push("/prescriptions")} />
        <ListRow icon="folder-open-outline" title="Health record" subtitle="Reports, vitals and past visits" onPress={() => router.push("/health")} />
        <ListRow icon="flask-outline" title="Lab tests" subtitle="Book tests and see your reports" onPress={() => router.push("/my-lab-tests")} />
        <ListRow icon="shield-checkmark-outline" title="Vaccines" onPress={() => router.push("/vaccines")} />
      </RowGroup>

      <RowGroup title="Family and payments">
        <ListRow icon="people-outline" title="Family" subtitle="Book and keep records for them too" onPress={() => router.push("/family")} />
        <ListRow icon="receipt-outline" title="Invoices" onPress={() => router.push("/invoices")} />
      </RowGroup>

      <RowGroup title="After your visit">
        <ListRow icon="chatbubbles-outline" title={t("consult.myConsults")} onPress={() => router.push("/consults")} />
        <ListRow icon="star-outline" title="Rate your visits" subtitle="Help others choose the right doctor" onPress={() => router.push("/reviews")} />
        <ListRow icon="time-outline" title="Waitlist" subtitle="Get told when an earlier slot opens" onPress={() => router.push("/waitlist")} />
      </RowGroup>
    </ScrollView>
  );
}

/** The appointment slip: date and time on the left, who and where on the right. */
function NextVisit({ visit, more }: { visit: AppointmentDto; more: number }) {
  const awaiting = isAwaitingPayment(visit);
  const ymd = istYmdOf(visit.startsAt);
  const today = ymd === istIsoDate();
  const queue = useLoad(
    () => api.visitQueuePosition(visit.id).then((r) => r.queue).catch(() => null),
    [visit.id],
    { enabled: today && (visit.status === "CONFIRMED" || visit.status === "CHECKED_IN"), pollMs: 60_000 },
  );
  const tone = awaiting ? "amber" : statusTone(visit.status);
  return (
    <Pressable
      onPress={() => router.push(`/visit/${visit.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Next visit: ${visit.doctor?.displayName ?? "your doctor"}, ${dayChipLabel(ymd)} at ${formatIstTime(visit.startsAt)}`}
      style={({ pressed }) => ({
        backgroundColor: colors.panel,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: pressed ? colors.primary : colors.border,
        padding: spacing.lg,
        gap: spacing.md,
      })}
    >
      <View style={{ flexDirection: "row", gap: spacing.md + 2 }}>
        <View
          style={{
            minWidth: 88,
            paddingHorizontal: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: colors.primarySoft,
            paddingVertical: spacing.sm + 2,
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
          }}
        >
          <Text style={[type.caption, { color: colors.primaryInk }]}>{dayChipLabel(ymd)}</Text>
          <Text style={[type.headline, { color: colors.primaryInk, fontVariant: ["tabular-nums"] }]}>
            {formatIstTime(visit.startsAt)}
          </Text>
        </View>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={[type.footnote, { color: colors.muted }]}>Next visit</Text>
          <Text style={[type.headline, { color: colors.ink }]} numberOfLines={1}>
            {visit.doctor?.displayName ?? "Your doctor"}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
            <Pill label={awaiting ? "Payment due" : statusLabel(visit.status)} tone={tone} />
            {visit.modality === "TELEMEDICINE" ? (
              <Text style={[type.footnote, { color: colors.muted }]}>Video visit</Text>
            ) : null}
          </View>
          {visit.familyMember?.fullName ? (
            <Text style={[type.footnote, { color: colors.muted }]}>For {visit.familyMember.fullName}</Text>
          ) : null}
        </View>
      </View>

      {queue.data ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            backgroundColor: colors.bg,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm + 2,
          }}
        >
          <Ionicons name="people-outline" size={16} color={colors.primary} />
          <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
            {queue.data.ahead === 0
              ? "You're next in line"
              : `${queue.data.ahead} ${queue.data.ahead === 1 ? "person" : "people"} ahead of you, about ${queue.data.etaMin} min`}
            {queue.data.runningLateMin ? ` · running ${queue.data.runningLateMin} min late` : ""}
          </Text>
        </View>
      ) : null}

      {awaiting ? (
        <Button label="Finish payment" compact onPress={() => router.push(`/visit/${visit.id}`)} />
      ) : null}
      {more > 0 ? (
        <Text style={[type.footnote, { color: colors.muted }]}>
          {more} more upcoming visit{more === 1 ? "" : "s"}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** A follow-up the doctor asked for, with a direct way to book it. */
function FollowUpCard({ followUp }: { followUp: FollowUp }) {
  const slug = followUp.doctor?.slug;
  const overdue = followUp.dueDate.slice(0, 10) < istIsoDate();
  return (
    <View
      style={{
        backgroundColor: colors.panel,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
        <Ionicons name="refresh-circle-outline" size={22} color={colors.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            Follow-up {overdue ? "was due" : "due"} {dayChipLabel(followUp.dueDate.slice(0, 10))}
          </Text>
          {followUp.doctor?.name ? (
            <Text style={[type.footnote, { color: colors.muted }]}>Suggested by {followUp.doctor.name}</Text>
          ) : null}
          {followUp.note ? (
            <Text style={[type.subhead, { color: colors.ink, marginTop: spacing.xs }]} numberOfLines={3}>
              {followUp.note}
            </Text>
          ) : null}
        </View>
      </View>
      {slug ? <Button label="Book follow-up" variant="ghost" compact onPress={() => router.push(`/book/${slug}`)} /> : null}
    </View>
  );
}
