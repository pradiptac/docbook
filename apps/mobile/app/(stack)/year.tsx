import { useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Button,
  ChipRow,
  Muted,
  Notice,
  Panel,
  Screen,
  StateView,
} from "@/components/ui";
import { MiniBars, StatTile } from "@/components/practice";
import { api } from "@/lib/api";
import { formatIstDate, rupees } from "@/lib/format";
import { colors, HUE_ORDER } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { useWorkspace } from "@/lib/workspace";

// The IST year when the screen module loads; a year change mid-session is harmless here.
const THIS_YEAR = new Date(Date.now() + 5.5 * 3_600_000).getUTCFullYear();
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** The year in review for the patient, doctor or clinic (by workspace), plus care points for patients. */
export default function YearScreen() {
  const { workspace } = useWorkspace();
  const scope =
    workspace === "doctor"
      ? "doctor"
      : workspace === "clinic"
        ? "clinic"
        : "patient";
  const [year, setYear] = useState<number | undefined>(undefined);
  const review = useLoad(() => api.getYearReview(scope, year), [scope, year], {
    fallback: "Could not load your year.",
  });
  const y = review.data;

  async function share() {
    if (!y) return;
    const lines = y.stats.map((s) => `${s.label}: ${s.value}`).join("\n");
    const title =
      scope === "patient"
        ? `My ${y.year} in health`
        : `Our ${y.year} at the practice`;
    await Share.share({ message: `${title}\n${lines}` }).catch(() => undefined);
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={review.refreshing}
            onRefresh={() => void review.reload()}
          />
        }
        contentContainerStyle={{ gap: 12, paddingBottom: 48 }}
      >
        <ChipRow
          options={[THIS_YEAR - 2, THIS_YEAR - 1, THIS_YEAR].map((v) => ({
            value: v,
            label: String(v),
          }))}
          value={year ?? y?.year ?? THIS_YEAR}
          onChange={setYear}
        />
        <StateView
          loading={review.loading}
          error={review.error}
          onRetry={() => void review.reload()}
        >
          {y ? (
            !y.hasData ? (
              <Notice tone="grey" icon="sparkles-outline">
                Nothing recorded for {y.year} yet.
              </Notice>
            ) : (
              <>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {y.stats.map((s, i) => (
                    <StatTile
                      key={s.key}
                      label={s.label}
                      value={s.value}
                      hint={s.hint}
                      hue={HUE_ORDER[i % HUE_ORDER.length]!}
                    />
                  ))}
                </View>
                <Panel style={{ gap: 8 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>
                    Month by month
                  </Text>
                  <MiniBars values={y.monthly} labels={MONTHS} />
                  <Muted>
                    {[
                      y.busiestMonth
                        ? `Busiest month: ${y.busiestMonth}`
                        : null,
                      y.busiestWeekday
                        ? `busiest day: ${y.busiestWeekday}`
                        : null,
                      y.topSpeciality ? `most seen: ${y.topSpeciality}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Muted>
                  {y.doctors?.length ? (
                    <Muted>Your doctors: {y.doctors.join(", ")}</Muted>
                  ) : null}
                </Panel>
                {y.next ? (
                  <Notice tone="sky" icon="arrow-forward-circle-outline">
                    {`${y.next.title}. ${y.next.body}`}
                  </Notice>
                ) : null}
                <Button
                  label="Share my year"
                  variant="ghost"
                  onPress={() => void share()}
                />
              </>
            )
          ) : null}
        </StateView>
        {scope === "patient" ? <CarePoints /> : null}
      </ScrollView>
    </Screen>
  );
}

function CarePoints() {
  const handle = useErrorHandler();
  const pts = useLoad(() => api.getCarePoints(), [], { fallback: "" });
  const [busy, setBusy] = useState(false);
  const p = pts.data;
  if (!p?.enabled) return null;

  async function redeem() {
    setBusy(true);
    try {
      const r = await api.redeemCarePoints();
      Alert.alert(
        "Coupon ready",
        `Use code ${r.code} for ${rupees(r.valuePaise)} off your next booking.`,
      );
      await pts.reload();
    } catch (err) {
      Alert.alert("Could not redeem", handle(err, "Please try again."));
    } finally {
      setBusy(false);
    }
  }

  const live = p.rewards.filter((r) => !r.used && !r.expired);
  return (
    <Panel style={{ gap: 8 }}>
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Care points</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <StatTile label="Balance" value={p.balance} hue="amber" />
        <StatTile
          label="Earned this year"
          value={p.earnedThisYear}
          hue="mint"
        />
      </View>
      <Muted>
        Earn points for visits, readings and vaccines. {p.redeemPoints} points
        give {rupees(p.redeemValuePaise)} off a booking.
      </Muted>
      <Button
        label={
          p.balance >= p.redeemPoints
            ? `Redeem ${p.redeemPoints} points`
            : `${p.redeemPoints - p.balance} more points to a coupon`
        }
        disabled={p.balance < p.redeemPoints}
        loading={busy}
        onPress={() => void redeem()}
      />
      {live.map((r) => (
        <Muted key={r.code}>
          Coupon {r.code}: {rupees(r.valuePaise)} off
          {r.endsAt ? ` until ${formatIstDate(r.endsAt)}` : ""}
        </Muted>
      ))}
      {p.history.slice(0, 5).map((h) => (
        <View key={h.id} style={{ flexDirection: "row", gap: 8 }}>
          <Text style={{ flex: 1, color: colors.ink, fontSize: 13 }}>
            {h.label}
          </Text>
          <Text
            style={{
              color: h.points > 0 ? colors.primary : colors.danger,
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            {h.points > 0 ? `+${h.points}` : h.points}
          </Text>
        </View>
      ))}
      <Button
        label="Book a visit"
        variant="ghost"
        compact
        onPress={() => router.push("/search")}
      />
    </Panel>
  );
}
