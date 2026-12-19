import { useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { LabBooking } from "@docbook/api-client";
import { Button, ErrorText, Muted, Notice, Panel, Pill, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { LAB_STATUS_KEYS, LAB_STATUS_TONE, LAB_STEPS, slotRange, slotWhen } from "@/lib/labs";
import { payScreenHref } from "@/lib/payments";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

function Line({ label, value, strong, tint }: { label: string; value: string; strong?: boolean; tint?: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Text style={{ color: strong ? colors.ink : colors.muted, fontWeight: strong ? "700" : "400" }}>{label}</Text>
      <Text style={{ color: tint ?? colors.ink, fontWeight: strong ? "700" : "500" }}>{value}</Text>
    </View>
  );
}

/** Patient: one lab order with its progress, report and cancel. */
export default function LabOrderScreen() {
  const t = useT();
  const { locale } = useLocale();
  const handle = useErrorHandler();
  const { id, paid } = useLocalSearchParams<{ id: string; paid?: string }>();
  const data = useLoad<LabBooking>(() => api.getMyLabBooking(String(id)), [id], { fallback: t("labs.errGeneric"), pollMs: 30_000 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const b = data.data;

  function cancel() {
    if (!b) return;
    const msg = b.paidPaise > 0 ? t("labs.cancelRefund", { percent: b.cancelRefundPercent, amount: rupees(b.cancelRefundPaise) }) : t("labs.cancelUnpaid");
    Alert.alert(t("labs.cancelOrder"), msg, [
      { text: t("labs.keepOrder"), style: "cancel" },
      {
        text: t("labs.cancelOrder"),
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            setError(null);
            try {
              data.setData(await api.cancelMyLabBooking(b.id));
            } catch (err) {
              setError(handle(err, t("labs.errGeneric")));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  }

  const reached = new Set(b?.history.map((h) => h.status) ?? []);
  const stepIdx = b ? LAB_STEPS.indexOf(b.status as (typeof LAB_STEPS)[number]) : -1;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
    >
      <Stack.Screen options={{ title: t("labs.myTitle"), headerTitle: t("labs.myTitle") }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {b ? (
          <>
            {paid === "1" && b.status !== "PENDING_PAYMENT" ? <Notice>{t("labs.paidBanner")}</Notice> : null}
            <Panel style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 18 }}>{b.lab.name}</Text>
                  <Muted>{`${slotWhen(b.slotStart, locale)} · ${slotRange(b.slotStart, b.slotEnd, locale)}`}</Muted>
                </View>
                <Pill label={t(LAB_STATUS_KEYS[b.status] ?? "labs.stBooked")} tone={LAB_STATUS_TONE[b.status] ?? "grey"} />
              </View>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <Ionicons name={b.mode === "HOME" ? "home-outline" : "business-outline"} size={16} color={colors.primary} />
                <Text style={{ color: colors.ink, flex: 1 }}>
                  {b.mode === "HOME" ? [b.addressLine, b.pincode].filter(Boolean).join(", ") : b.lab.address ?? b.lab.name}
                </Text>
              </View>
              {b.cancelReason ? <Muted>{b.cancelReason}</Muted> : null}
            </Panel>

            {b.status !== "CANCELLED" && b.status !== "PENDING_PAYMENT" ? (
              <Panel style={{ gap: 10 }}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("labs.progress")}</Text>
                {LAB_STEPS.map((s, i) => {
                  const done = i <= stepIdx || reached.has(s);
                  return (
                    <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Ionicons name={done ? "checkmark-circle" : "ellipse-outline"} size={20} color={done ? colors.primary : colors.border} />
                      <Text style={{ color: done ? colors.ink : colors.muted, fontWeight: i === stepIdx ? "700" : "400" }}>{t(LAB_STATUS_KEYS[s]!)}</Text>
                    </View>
                  );
                })}
              </Panel>
            ) : null}

            {b.reportRecordId ? (
              <Panel style={{ gap: 6 }}>
                <Button label={t("labs.openReport")} onPress={() => router.push("/health")} />
                <Muted>{t("labs.reportSaved")}</Muted>
              </Panel>
            ) : null}

            <Panel style={{ gap: 6 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("labs.testsHeading")}</Text>
              {b.items.map((i) => (
                <Line key={i.id} label={i.name} value={rupees(i.pricePaise)} />
              ))}
              {b.collectionFeePaise > 0 ? <Line label={t("labs.collectionFee")} value={rupees(b.collectionFeePaise)} /> : null}
              {b.discountPaise > 0 ? <Line label={t("labs.couponLine", { code: b.couponCode ?? "" })} value={`−${rupees(b.discountPaise)}`} tint={colors.primary} /> : null}
              {b.creditPaise > 0 ? <Line label={t("offers.creditUsed")} value={`−${rupees(b.creditPaise)}`} tint={colors.primary} /> : null}
              <Line label={t("labs.total")} value={rupees(b.totalPaise)} strong />
              {b.refundedPaise > 0 ? <Line label={t("labs.refunded")} value={rupees(b.refundedPaise)} tint={colors.primary} /> : null}
            </Panel>

            <ErrorText>{error}</ErrorText>
            {b.status === "PENDING_PAYMENT" && b.payment ? (
              <Button label={t("labs.payNow")} onPress={() => router.push(payScreenHref(b.payment!.id))} />
            ) : null}
            {b.canCancel ? <Button variant="ghost" label={t("labs.cancelOrder")} loading={busy} onPress={cancel} /> : null}
          </>
        ) : null}
      </StateView>
    </ScrollView>
  );
}
