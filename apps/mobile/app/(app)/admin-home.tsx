import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiClientError } from "@docbook/api-client";
import { ChipRow, ErrorText, ListRow, RowGroup, SectionTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/session";
import { webScreenHref } from "@/lib/web-session";
import { colors, hueAt, hues, radius, spacing, type, type Hue } from "@/lib/theme";

type Report = Awaited<ReturnType<typeof api.getAdminAnalyticsReport>>;
type Overview = Awaited<ReturnType<typeof api.getAdminOverview>>;
type IconName = keyof typeof Ionicons.glyphMap;

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

/** One figure with a coloured icon tile and its change against the period before. */
function Stat({ icon, hue, label, value, delta }: { icon: IconName; hue: Hue; label: string; value: string; delta?: number | null }) {
  const h = hues[hue];
  const up = (delta ?? 0) >= 0;
  return (
    <View
      style={{
        flexBasis: "47%",
        flexGrow: 1,
        backgroundColor: colors.panel,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: spacing.md,
        gap: spacing.sm,
      }}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: h.soft, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={16} color={h.ink} />
        </View>
        <Text style={[type.footnote, { color: colors.muted, flex: 1 }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[type.title, { color: colors.ink, fontVariant: ["tabular-nums"] }]}>{value}</Text>
      {delta !== undefined ? (
        <Text style={[type.caption, { color: delta == null ? colors.muted : up ? hues.mint.ink : hues.rose.ink }]}>
          {delta == null ? "New this period" : `${up ? "+" : ""}${delta}% vs previous`}
        </Text>
      ) : null}
    </View>
  );
}

/** Ranked list with thin coloured bars. */
function Bars({ rows, empty }: { rows: Array<{ key: string; count: number }>; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <Text style={[type.footnote, { color: colors.muted, padding: spacing.md }]}>{empty}</Text>;
  return (
    <View style={{ padding: spacing.md, gap: spacing.md }}>
      {rows.map((r, i) => {
        const h = hues[hueAt(i)];
        return (
          <View key={r.key} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
              <Text style={[type.subhead, { color: colors.ink, flex: 1 }]} numberOfLines={1}>
                {r.key}
              </Text>
              <Text style={[type.subhead, { color: colors.muted, fontVariant: ["tabular-nums"] }]}>{r.count.toLocaleString("en-IN")}</Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.greySoft, overflow: "hidden" }}>
              <View style={{ width: `${Math.max(4, (r.count / max) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: h.ink }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Daily visitors as small columns: enough to see a trend on a phone. */
function Trend({ series }: { series: Report["series"] }) {
  const max = Math.max(1, ...series.map((d) => d.visitors));
  const shown = series.slice(-30);
  return (
    <View
      style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, height: 72, paddingHorizontal: spacing.md, paddingTop: spacing.md }}
      accessibilityLabel={`Visitors per day, highest ${max}`}
    >
      {shown.map((d) => (
        <View
          key={d.date}
          style={{
            flex: 1,
            height: `${Math.max(4, (d.visitors / max) * 100)}%`,
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            backgroundColor: d.bookings > 0 ? hues.lavender.ink : hues.teal.ink,
            opacity: d.visitors ? 1 : 0.25,
          }}
        />
      ))}
    </View>
  );
}

/**
 * Super Admin home: what needs a decision (verifications, tickets, failed
 * jobs), then how the site is doing (first-party analytics).
 */
export default function AdminHomeScreen() {
  const { roles } = useSession();
  const insets = useSafeAreaInsets();
  const isAdmin = roles.includes("SUPER_ADMIN");
  const [days, setDays] = useState(7);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [jobsEnabled, setJobsEnabled] = useState<boolean | null>(null);
  const [failedJobs, setFailedJobs] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setRefreshing(true);
    setError(null);
    try {
      const [ov, jobs, tickets, rep] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminJobs().catch(() => ({ enabled: false, queues: [] })),
        api.listAdminTickets(),
        api.getAdminAnalyticsReport(days).catch(() => null),
      ]);
      setOverview(ov);
      setReport(rep);
      setJobsEnabled(jobs.enabled);
      setFailedJobs(jobs.queues.reduce((sum, q) => sum + (q.counts?.failed ?? 0), 0));
      setOpenTickets(tickets.results.filter((t) => t.status !== "CLOSED").length);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load the admin overview.");
    } finally {
      setRefreshing(false);
    }
  }, [isAdmin, days]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!isAdmin) return <Redirect href="/(app)" />;
  const web = (path: string, title = "Admin") => router.push(webScreenHref(path, title));
  const n = (v: number) => v.toLocaleString("en-IN");

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: spacing.screen, paddingTop: insets.top + spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl + spacing.sm }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={colors.primary} />}
    >
      <View style={{ gap: spacing.xs }}>
        <Text style={[type.footnote, { color: colors.muted }]}>Super Admin</Text>
        <Text accessibilityRole="header" style={[type.largeTitle, { color: colors.ink }]}>
          Platform today
        </Text>
      </View>
      <ErrorText>{error}</ErrorText>

      {overview ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <Stat icon="calendar-outline" hue="teal" label="Appointments today" value={n(overview.appointmentsToday)} />
          <Stat icon="card-outline" hue="mint" label="Payments today" value={n(overview.paymentsToday)} />
          <Stat icon="medkit-outline" hue="sky" label="Doctors live" value={n(overview.approvedDoctors)} />
          <Stat icon="business-outline" hue="peach" label="Clinics live" value={n(overview.approvedClinics)} />
        </View>
      ) : null}

      <RowGroup title="Needs a decision">
        <ListRow
          icon="shield-checkmark-outline"
          tone="amber"
          title="Doctor verifications"
          badge={overview?.pendingDoctors}
          right={overview && !overview.pendingDoctors ? "None" : null}
          onPress={() => web("/admin/verifications", "Verifications")}
          external
        />
        <ListRow
          icon="business-outline"
          tone="peach"
          title="Clinic verifications"
          badge={overview?.pendingClinics}
          right={overview && !overview.pendingClinics ? "None" : null}
          onPress={() => web("/admin/verifications", "Verifications")}
          external
        />
        <ListRow
          icon="help-buoy-outline"
          tone="sky"
          title="Open support tickets"
          badge={openTickets}
          right={openTickets ? null : "None"}
          onPress={() => web("/admin/support-tickets", "Support")}
          external
        />
        <ListRow
          icon="pulse-outline"
          tone={failedJobs ? "rose" : "mint"}
          title="Background jobs"
          subtitle={jobsEnabled === false ? "Queue offline (no Redis)" : failedJobs ? `${failedJobs} failed` : "Running"}
          onPress={() => web("/admin/jobs", "Jobs")}
          external
        />
      </RowGroup>

      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <SectionTitle>Site analytics</SectionTitle>
          <Pressable onPress={() => web(`/admin/analytics?days=${days}`, "Analytics")} accessibilityRole="link" hitSlop={8}>
            <Text style={[type.footnote, { color: colors.primaryInk, fontWeight: "600" }]}>Full report</Text>
          </Pressable>
        </View>
        <ChipRow options={RANGES} value={days} onChange={setDays} />
      </View>

      {report ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <Stat icon="people-outline" hue="teal" label="Visitors" value={n(report.totals.visitors)} delta={report.change.visitors} />
            <Stat icon="eye-outline" hue="sky" label="Page views" value={n(report.totals.views)} delta={report.change.views} />
            <Stat icon="calendar-number-outline" hue="lavender" label="Bookings" value={n(report.totals.bookings)} delta={report.change.bookings} />
            <Stat icon="wallet-outline" hue="mint" label="Revenue" value={rupees(report.totals.revenuePaise)} delta={report.change.revenue} />
            <Stat icon="person-add-outline" hue="peach" label="Sign-ups" value={n(report.totals.signups)} delta={report.change.signups} />
            <Stat icon="trending-up-outline" hue="amber" label="Visit to booking" value={`${report.totals.conversion}%`} />
          </View>

          <RowGroup title="Visitors per day">
            <Trend series={report.series} />
            <View style={{ flexDirection: "row", gap: spacing.lg, padding: spacing.md }}>
              <Legend color={hues.teal.ink} label="Visitors" />
              <Legend color={hues.lavender.ink} label="Days with bookings" />
            </View>
          </RowGroup>

          <RowGroup title="Booking funnel">
            <Bars rows={report.funnel} empty="No visits counted yet." />
          </RowGroup>
          <RowGroup title="What people search for">
            <Bars rows={report.topSearches.slice(0, 6)} empty="No searches yet." />
          </RowGroup>
          <RowGroup title="Where visitors come from">
            <Bars rows={report.referrers.slice(0, 5)} empty="No visits yet." />
          </RowGroup>
          <RowGroup title="Devices">
            <Bars rows={report.devices} empty="No visits yet." />
          </RowGroup>
        </>
      ) : (
        <Text style={[type.footnote, { color: colors.muted }]}>
          Analytics are not available. Turn on visitor counting in Settings → Analytics and tracking on the web.
        </Text>
      )}

      <RowGroup title="On the web">
        <ListRow icon="search-outline" title="SEO, AEO and GEO" subtitle="Search and AI readiness" onPress={() => web("/admin/settings?section=seo", "SEO, AEO and GEO")} external />
        <ListRow icon="settings-outline" title="All settings" onPress={() => web("/admin/settings", "Settings")} external />
      </RowGroup>
    </ScrollView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}
