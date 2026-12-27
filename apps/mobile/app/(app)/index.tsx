import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Redirect, router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { VITAL_SPECS, type AppointmentDto, type VitalDto, type VitalType } from "@docbook/api-client";
import { Button, IconTile, ListRow, Notice, Pill, RowGroup, StateView, statusTone, type IconName } from "@/components/ui";
import { InboxBell } from "@/components/tab-bar";
import { api } from "@/lib/api";
import { dayChipLabel, formatCalendarDate, formatIstDate, formatIstTime, istIsoDate, istYmdOf, statusLabel } from "@/lib/format";
import { isAwaitingPayment } from "@/lib/payments";
import { colors, hueFor, hues, radius, shadow, spacing, type, type Hue } from "@/lib/theme";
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

/** Four everyday shortcuts under the dashboard, each to an existing screen. */
const ACTIONS: Array<{ label: string; icon: IconName; hue: Hue; href: Href }> = [
  { label: "Book visit", icon: "calendar-outline", hue: "teal", href: "/(app)/search" },
  { label: "Medicines", icon: "medkit-outline", hue: "sky", href: "/medicines" },
  { label: "Records", icon: "folder-open-outline", hue: "lavender", href: "/health" },
  { label: "Lab tests", icon: "flask-outline", hue: "peach", href: "/my-lab-tests" },
];

/** "Good morning" by the time of day in India. */
function greeting() {
  const h = new Date(Date.now() + 330 * 60_000).getUTCHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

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
  const record = useLoad(() => api.getHealthRecord("self"), [], { enabled });
  const inbox = useLoad(() => api.unreadInboxCount().then((r) => r.unread).catch(() => 0), [], { enabled });
  if (!me) return <GuestHome />;
  if (workspace !== "patient") return <Redirect href={WORKSPACE_HOME[workspace]} />;
  if (simple.on) return <SimpleHome />;
  const now = Date.now();
  const upcoming = (visits.data ?? [])
    .filter((a) => UPCOMING.has(a.status) && new Date(a.endsAt).getTime() > now - 3_600_000)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];
  const due = (followUps.data ?? []).slice(0, 2);
  const first = me.user.name?.trim().split(/\s+/)[0] ?? "";
  const reload = () => {
    void visits.reload();
    void followUps.reload();
    void record.reload();
    void inbox.reload();
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        padding: spacing.screen,
        paddingTop: insets.top + spacing.md,
        gap: spacing.lg,
        paddingBottom: spacing.xxl + spacing.sm,
      }}
      refreshControl={<RefreshControl refreshing={visits.refreshing} onRefresh={reload} tintColor={colors.primary} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <RoundButton icon="grid-outline" label="More" onPress={() => router.push("/(app)/more")} />
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.ink }]} numberOfLines={1}>
            {greeting()}
            {first ? `, ${first}` : ""}
          </Text>
          <Text style={[type.footnote, { color: colors.muted }]} numberOfLines={1}>
            {formatCalendarDate(istIsoDate())}
          </Text>
        </View>
        <View style={{ marginRight: -14 }}>
          <InboxBell unread={inbox.data ?? 0} />
        </View>
      </View>

      <Pressable
        onPress={() => router.push("/(app)/search")}
        accessibilityRole="search"
        accessibilityLabel="Search doctors, specialities"
        style={({ pressed }) => [
          {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm + 2,
            backgroundColor: pressed ? colors.greySoft : colors.panel,
            borderRadius: radius.pill,
            paddingLeft: spacing.lg + 2,
            paddingRight: spacing.sm,
            minHeight: 52,
          },
          shadow.card,
        ]}
      >
        <Text style={[type.subhead, { color: colors.muted, flex: 1 }]}>Search doctors, specialities</Text>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="search" size={18} color={colors.primaryInk} />
        </View>
      </Pressable>

      <HealthOverview vitals={record.data?.vitals ?? []} loaded={!!record.data} />

      <View style={{ gap: spacing.sm }}>
        <SectionHead title="Upcoming visit" action={upcoming.length ? { label: "View all", onPress: () => router.push("/(app)/appointments") } : undefined} />
        <StateView loading={visits.loading} error={visits.error} onRetry={() => void visits.reload()}>
          {next ? (
            <NextVisit visit={next} more={upcoming.length - 1} />
          ) : (
            <Notice icon="calendar-outline">No upcoming visits. Book one whenever you need care.</Notice>
          )}
        </StateView>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHead title="Quick actions" />
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {ACTIONS.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => router.push(a.href)}
              accessibilityRole="button"
              style={({ pressed }) => [
                {
                  flex: 1,
                  alignItems: "center",
                  gap: spacing.sm,
                  paddingVertical: spacing.md,
                  paddingHorizontal: 2,
                  borderRadius: radius.lg,
                  backgroundColor: pressed ? colors.greySoft : colors.panel,
                },
                shadow.card,
              ]}
            >
              <IconTile icon={a.icon} tone={a.hue} size={42} />
              <Text style={[type.caption, { color: colors.ink, textAlign: "center" }]} numberOfLines={1}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHead title="Find care for" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.sm }}>
          {QUICK.map((n) => (
            <Pressable
              key={n.label}
              onPress={() => router.push({ pathname: "/(app)/search", params: { q: n.q } })}
              accessibilityRole="button"
              accessibilityLabel={`Find a doctor for ${n.label}`}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                paddingLeft: 6,
                paddingRight: spacing.md + 2,
                paddingVertical: 6,
                borderRadius: radius.pill,
                backgroundColor: pressed ? hues[n.hue].soft : colors.panel,
                borderWidth: 1,
                borderColor: colors.border,
              })}
            >
              <IconTile icon={n.icon} tone={n.hue} size={30} />
              <Text style={[type.footnote, { color: colors.ink, fontWeight: "500" }]} numberOfLines={1}>
                {n.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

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
        style={({ pressed }) => [
          {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            backgroundColor: pressed ? colors.greySoft : colors.panel,
            borderRadius: radius.lg,
            padding: spacing.lg,
          },
          shadow.card,
        ]}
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

function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: pressed ? colors.greySoft : colors.panel,
          alignItems: "center",
          justifyContent: "center",
        },
        shadow.card,
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}

function SectionHead({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text accessibilityRole="header" style={[type.headline, { color: colors.ink, flex: 1 }]}>
        {title}
      </Text>
      {action ? (
        <Pressable onPress={action.onPress} accessibilityRole="button" hitSlop={8}>
          <Text style={[type.footnote, { color: colors.primary, fontWeight: "600" }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const VITAL_LOOK: Record<VitalType, { icon: IconName; hue: Hue; label: string }> = {
  pulse: { icon: "heart-outline", hue: "rose", label: "Heart rate" },
  bp: { icon: "pulse-outline", hue: "sky", label: "Blood pressure" },
  sugar: { icon: "water-outline", hue: "amber", label: "Blood sugar" },
  weight: { icon: "barbell-outline", hue: "lavender", label: "Weight" },
  spo2: { icon: "fitness-outline", hue: "mint", label: "Oxygen" },
  temp: { icon: "thermometer-outline", hue: "peach", label: "Temperature" },
};
const VITAL_ORDER: VitalType[] = ["pulse", "bp", "sugar", "weight", "spo2", "temp"];

/** Latest of each reading the patient logged; nothing is shown that was not recorded. */
function HealthOverview({ vitals, loaded }: { vitals: VitalDto[]; loaded: boolean }) {
  if (!loaded) return null;
  const latest = new Map<VitalType, VitalDto>();
  for (const v of vitals) {
    const seen = latest.get(v.type);
    if (!seen || v.takenAt > seen.takenAt) latest.set(v.type, v);
  }
  const shown = VITAL_ORDER.filter((k) => latest.has(k)).slice(0, 4);
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHead title="Health overview" action={{ label: shown.length ? "View all" : "Add", onPress: () => router.push("/health?tab=vitals") }} />
      {shown.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {shown.map((k) => {
            const v = latest.get(k)!;
            const look = VITAL_LOOK[k];
            const value = k === "bp" && v.value2 != null ? `${v.value}/${v.value2}` : String(v.value);
            return (
              <Pressable
                key={k}
                onPress={() => router.push("/health?tab=vitals")}
                accessibilityRole="button"
                accessibilityLabel={`${look.label} ${value} ${VITAL_SPECS[k].unit}, ${formatIstDate(v.takenAt)}`}
                style={({ pressed }) => [
                  {
                    flexBasis: "47%",
                    flexGrow: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm + 2,
                    padding: spacing.md,
                    borderRadius: radius.lg,
                    backgroundColor: pressed ? colors.greySoft : colors.panel,
                  },
                  shadow.card,
                ]}
              >
                <IconTile icon={look.icon} tone={look.hue} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: colors.muted }]} numberOfLines={1}>
                    {look.label}
                  </Text>
                  <Text style={{ color: colors.ink, fontSize: 18, fontWeight: "600", fontVariant: ["tabular-nums"] }} numberOfLines={1}>
                    {value} <Text style={[type.caption, { color: colors.muted }]}>{VITAL_SPECS[k].unit}</Text>
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>{formatIstDate(v.takenAt)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <ListRowCard
          icon="pulse-outline"
          hue="rose"
          title="Track your BP, sugar and pulse"
          subtitle="Add a reading and your latest values show here"
          onPress={() => router.push("/health?tab=vitals")}
        />
      )}
    </View>
  );
}

function ListRowCard({ icon, hue, title, subtitle, onPress }: { icon: IconName; hue: Hue; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          padding: spacing.md + 2,
          borderRadius: radius.lg,
          backgroundColor: pressed ? colors.greySoft : colors.panel,
        },
        shadow.card,
      ]}
    >
      <IconTile icon={icon} tone={hue} size={42} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}>{title}</Text>
        <Text style={[type.footnote, { color: colors.muted }]}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

function initials(name: string | null | undefined) {
  return (name ?? "Dr")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** The appointment card: doctor on the left, date and time below, as in the reference. */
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
  const place = visit.clinicBranch?.name ?? visit.practiceLocation?.name ?? null;
  return (
    <Pressable
      onPress={() => router.push(`/visit/${visit.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Next visit: ${visit.doctor?.displayName ?? "your doctor"}, ${dayChipLabel(ymd)} at ${formatIstTime(visit.startsAt)}`}
      style={({ pressed }) => [
        {
          backgroundColor: pressed ? colors.greySoft : colors.panel,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.md,
        },
        shadow.card,
      ]}
    >
      <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: hues[hueFor(visit.doctor?.slug ?? visit.id)].soft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={[type.headline, { color: hues[hueFor(visit.doctor?.slug ?? visit.id)].ink }]}>
            {initials(visit.doctor?.displayName)}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[type.headline, { color: colors.ink }]} numberOfLines={1}>
            {visit.doctor?.displayName ?? "Your doctor"}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
            <Pill label={awaiting ? "Payment due" : statusLabel(visit.status)} tone={tone} />
            {visit.modality === "TELEMEDICINE" ? (
              <Text style={[type.footnote, { color: colors.muted }]}>Video visit</Text>
            ) : place ? (
              <Text style={[type.footnote, { color: colors.muted, flexShrink: 1 }]} numberOfLines={1}>
                {place}
              </Text>
            ) : null}
          </View>
          {visit.familyMember?.fullName ? (
            <Text style={[type.footnote, { color: colors.muted }]}>For {visit.familyMember.fullName}</Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.lg,
          backgroundColor: colors.mint,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
          <Ionicons name="calendar-outline" size={16} color={hues.teal.ink} />
          <Text style={[type.footnote, { color: colors.ink, fontWeight: "600" }]} numberOfLines={1}>
            {dayChipLabel(ymd)}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="time-outline" size={16} color={hues.peach.ink} />
          <Text style={[type.footnote, { color: colors.ink, fontWeight: "600", fontVariant: ["tabular-nums"] }]}>
            {formatIstTime(visit.startsAt)}
          </Text>
        </View>
      </View>

      {queue.data ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            backgroundColor: hues.sky.soft,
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
      style={[{ backgroundColor: colors.panel, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }, shadow.card]}
    >
      <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
        <IconTile icon="refresh-outline" tone="mint" size={38} />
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
