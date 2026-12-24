import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import type { RiskVisit } from "@docbook/api-client";
import {
  ChipRow,
  ErrorText,
  LinkButton,
  Muted,
  Notice,
  Panel,
  Pill,
  Screen,
  SectionTitle,
  StateView,
  type PillTone,
} from "@/components/ui";
import { usePracticeScope } from "@/components/practice";
import { api } from "@/lib/api";
import { dayChipLabel, formatIst, formatIstTime } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const RISK: Record<RiskVisit["level"], { label: string; tone: PillTone }> = {
  high: { label: "High risk", tone: "rose" },
  medium: { label: "Some risk", tone: "amber" },
  low: { label: "Low risk", tone: "mint" },
};

/** Visits likely to be missed (ask to confirm) and free slots to offer to the waitlist. */
export default function SlotsScreen() {
  const scope = usePracticeScope();
  const handle = useErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offerFor, setOfferFor] = useState<string | null>(null);
  const risk = useLoad(() => api.getVisitsAtRisk(scope), [scope], {
    fallback: "Could not load upcoming visits.",
  });
  const slots = useLoad(() => api.getOpenSlots(scope), [scope], {
    fallback: "Could not load open slots.",
  });

  async function run(
    key: string,
    fn: () => Promise<unknown>,
    fallback: string,
  ) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      setOfferFor(null);
      await Promise.all([risk.reload(), slots.reload()]);
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  const atRisk = (risk.data ?? []).filter(
    (v) => v.level !== "low" || !v.confirmed,
  );
  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={risk.refreshing || slots.refreshing}
            onRefresh={() => void Promise.all([risk.reload(), slots.reload()])}
          />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        <ErrorText>{error}</ErrorText>
        <SectionTitle>Next 48 hours</SectionTitle>
        <StateView
          loading={risk.loading}
          error={risk.error}
          onRetry={() => void risk.reload()}
        >
          {atRisk.length === 0 ? (
            <Notice tone="mint">No visits at risk of a no-show.</Notice>
          ) : null}
          {atRisk.map((v) => (
            <Panel key={v.appointmentId} style={{ gap: 6 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Text style={{ flex: 1, color: colors.ink, fontWeight: "700" }}>
                  {v.patientName}
                </Text>
                <Pill label={RISK[v.level].label} tone={RISK[v.level].tone} />
              </View>
              <Muted>
                {formatIst(v.startsAt)}
                {scope === "clinic" ? ` · ${v.doctorName}` : ""}
                {v.confirmed ? " · confirmed" : ""}
              </Muted>
              {v.reasons.length ? <Muted>{v.reasons.join(" · ")}</Muted> : null}
              {v.confirmed ? null : v.nudgedAt ? (
                <Muted>Asked to confirm at {formatIstTime(v.nudgedAt)}</Muted>
              ) : (
                <LinkButton
                  label={
                    busy === v.appointmentId ? "Sending…" : "Ask to confirm"
                  }
                  disabled={busy === v.appointmentId}
                  onPress={() =>
                    void run(
                      v.appointmentId,
                      () => api.sendConfirmNudge(scope, v.appointmentId),
                      "Could not send.",
                    )
                  }
                />
              )}
            </Panel>
          ))}
        </StateView>
        <SectionTitle>Open slots</SectionTitle>
        <StateView
          loading={slots.loading}
          error={slots.error}
          onRetry={() => void slots.reload()}
        >
          {(slots.data ?? []).filter((d) => d.free > 0).length === 0 ? (
            <Notice tone="grey">No free slots in the next three days.</Notice>
          ) : null}
          {(slots.data ?? [])
            .filter((d) => d.free > 0)
            .map((d) => (
              <Panel key={`${d.doctorSlug}-${d.date}`} style={{ gap: 6 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Text
                    style={{ flex: 1, color: colors.ink, fontWeight: "700" }}
                  >
                    {dayChipLabel(d.date)}
                    {scope === "clinic" ? ` · ${d.doctorName}` : ""}
                  </Text>
                  <Pill label={`${d.free} free`} tone="sky" />
                </View>
                <Muted>
                  {d.slots.slice(0, 8).map(formatIstTime).join(", ")}
                  {d.slots.length > 8 ? "…" : ""}
                </Muted>
                {d.recallCount ? (
                  <Muted>
                    {d.recallCount} on the recall list could fill these.
                  </Muted>
                ) : null}
                {d.waitlist.map((w) => (
                  <View key={w.id} style={{ gap: 4 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Text style={{ flex: 1, color: colors.ink }}>
                        {w.patientName} is waiting
                      </Text>
                      {w.offeredFor ? (
                        <Pill
                          label={`Offered ${formatIstTime(w.offeredFor)}`}
                          tone="lavender"
                        />
                      ) : (
                        <LinkButton
                          label={offerFor === w.id ? "Close" : "Offer a slot"}
                          onPress={() =>
                            setOfferFor(offerFor === w.id ? null : w.id)
                          }
                        />
                      )}
                    </View>
                    {offerFor === w.id ? (
                      <ChipRow
                        options={d.slots.map((s) => ({
                          value: s,
                          label: formatIstTime(s),
                          disabled: busy === w.id,
                        }))}
                        value={null}
                        onChange={(s) =>
                          void run(
                            w.id,
                            () => api.offerOpenSlot(scope, w.id, s),
                            "Could not offer the slot.",
                          )
                        }
                      />
                    ) : null}
                  </View>
                ))}
              </Panel>
            ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
