import { useRef, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CarePlan, MyCarePlan } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { Button, ErrorText, Muted, Notice, Panel, Pill, StateView, ToggleRow } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { payScreenHref } from "@/lib/payments";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const PERIOD: Record<string, MessageKey> = {
  MONTHLY: "offers.perMonth",
  QUARTERLY: "offers.perQuarter",
  YEARLY: "offers.perYear",
};

function Meter({ label, used, total }: { label: string; used: number; total: number }) {
  const t = useT();
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>{label}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{t("offers.usedOf", { used, total })}</Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.greySoft, overflow: "hidden" }}>
        <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
      </View>
    </View>
  );
}

function PlanCard({ plan, onBuy, busy }: { plan: CarePlan; onBuy: () => void; busy: boolean }) {
  const t = useT();
  const row = (icon: React.ComponentProps<typeof Ionicons>["name"], text: string) => (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
      <Ionicons name={icon} size={16} color={colors.primary} style={{ marginTop: 1 }} />
      <Text style={{ color: colors.ink, flex: 1 }}>{text}</Text>
    </View>
  );
  return (
    <Panel style={{ gap: 10 }}>
      <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 17 }}>{plan.name}</Text>
      {plan.description ? <Muted>{plan.description}</Muted> : null}
      <Text style={{ color: colors.ink }}>
        <Text style={{ fontWeight: "700", fontSize: 24 }}>{rupees(plan.pricePaise)}</Text>
        <Text style={{ color: colors.muted }}> {t(PERIOD[plan.period] ?? "offers.perMonth")}</Text>
      </Text>
      {row("checkmark-circle-outline", t("offers.planConsultsMonth", { n: plan.consultsPerMonth }))}
      {row("checkmark-circle-outline", t("offers.planConsultsDay", { n: plan.consultsPerDay }))}
      {row("people-outline", plan.membersCovered > 1 ? t("offers.planMembersN", { n: plan.membersCovered - 1 }) : t("offers.planMembersSelf"))}
      {row("medkit-outline", plan.specialities.length ? plan.specialities.join(", ") : t("offers.planAllSpecialities"))}
      <Button label={t("offers.planBuy")} onPress={onBuy} loading={busy} />
    </Panel>
  );
}

/** Patient care plan: buy a plan, see this month's use, pick covered family. */
export default function CarePlanScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<MyCarePlan>(() => api.getMyCarePlan(), [], { fallback: t("offers.errGeneric") });
  const [buying, setBuying] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const idem = useRef(`m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  const d = data.data;
  const sub = d?.subscription ?? null;

  async function buy(code: string) {
    setBuying(code);
    setError(null);
    try {
      const res = await api.buyCarePlan({ planCode: code, idempotencyKey: `${code}:${idem.current}` });
      if (res.order.provider === "sandbox") {
        await api.simulatePaymentCapture(res.payment.id);
        setNotice(t("offers.planPaidBanner"));
        await data.reload();
      } else {
        router.push(payScreenHref(res.payment.id));
      }
    } catch (err) {
      setError(handle(err, t("offers.errGeneric")));
    } finally {
      setBuying(null);
    }
  }

  function cancel() {
    if (!sub) return;
    const date = sub.currentPeriodEnd ? formatCalendarDate(sub.currentPeriodEnd.slice(0, 10), { weekday: false }) : "";
    Alert.alert(t("offers.planCancel"), t("offers.planCancelConfirm", { date }), [
      { text: t("offers.planKeep"), style: "cancel" },
      {
        text: t("offers.planCancel"),
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              data.setData(await api.cancelCarePlan());
              setNotice(t("offers.planCancelDone"));
            } catch (err) {
              setError(handle(err, t("offers.errGeneric")));
            }
          })();
        },
      },
    ]);
  }

  async function toggleMember(id: string, on: boolean) {
    if (!sub) return;
    const next = on ? [...sub.coveredMemberIds, id] : sub.coveredMemberIds.filter((x) => x !== id);
    setSaving(true);
    setError(null);
    try {
      data.setData(await api.setCarePlanMembers(next));
    } catch (err) {
      setError(handle(err, t("offers.errGeneric")));
    } finally {
      setSaving(false);
    }
  }

  const others = d?.family.filter((f) => f.relationship !== "SELF") ?? [];
  const seats = sub ? sub.plan.membersCovered - 1 : 0;
  const endDate = sub?.currentPeriodEnd ? formatCalendarDate(sub.currentPeriodEnd.slice(0, 10), { weekday: false }) : "";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
    >
      <Stack.Screen options={{ title: t("offers.myPlan"), headerTitle: t("offers.myPlan") }} />
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{t("offers.planTitle")}</Text>
        <Muted>{t("offers.planIntro")}</Muted>
      </View>
      {notice ? <Notice>{notice}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d && !d.enabled ? <Notice tone="grey">{t("offers.planNone")}</Notice> : null}
        {sub ? (
          <>
            <Panel style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="heart-circle-outline" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 17 }}>{sub.plan.name}</Text>
                  <Muted>{`${rupees(sub.plan.pricePaise)} ${t(PERIOD[sub.plan.period] ?? "offers.perMonth")}`}</Muted>
                </View>
                <Pill label={sub.status === "ACTIVE" ? t("offers.planActive") : t("offers.planEnding")} tone={sub.status === "ACTIVE" ? "teal" : "grey"} />
              </View>
              <Muted>{sub.renews ? t("offers.planRenews", { date: endDate }) : t("offers.planEnds", { date: endDate })}</Muted>
              <Meter label={t("offers.planUsageMonth")} used={sub.usage.month} total={sub.plan.consultsPerMonth} />
              <Meter label={t("offers.planUsageDay")} used={sub.usage.day} total={sub.plan.consultsPerDay} />
              <Muted>
                {sub.plan.specialities.length ? t("offers.planCoversList", { list: sub.plan.specialities.join(", ") }) : t("offers.planAllSpecialities")}
              </Muted>
              <Button label={t("offers.planStartConsult")} onPress={() => router.push("/consult")} />
              {sub.renews ? <Button label={t("offers.planCancel")} variant="ghost" onPress={cancel} /> : null}
            </Panel>
            <Panel style={{ gap: 8 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("offers.planMembersTitle")}</Text>
              <Muted>{seats > 0 ? t("offers.planMembersHint", { n: seats }) : t("offers.planMembersSelfOnly")}</Muted>
              {seats > 0 && others.length === 0 ? (
                <Button label={t("offers.planAddFamily")} variant="ghost" onPress={() => router.push("/family")} />
              ) : null}
              {seats > 0
                ? others.map((f) => {
                    const on = sub.coveredMemberIds.includes(f.id);
                    return (
                      <ToggleRow
                        key={f.id}
                        label={f.name}
                        hint={f.relationship.toLowerCase()}
                        value={on}
                        disabled={saving || (!on && sub.coveredMemberIds.length >= seats)}
                        onChange={(v) => void toggleMember(f.id, v)}
                      />
                    );
                  })
                : null}
            </Panel>
            <Panel style={{ gap: 6 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("offers.planRecent")}</Text>
              {sub.recent.length ? (
                sub.recent.map((u) => (
                  <View key={u.consultId} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                    <Text style={{ color: colors.ink, flex: 1 }} onPress={() => router.push(`/consult/${u.consultId}`)}>
                      {u.topic}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{formatCalendarDate(u.createdAt.slice(0, 10), { weekday: false })}</Text>
                  </View>
                ))
              ) : (
                <Muted>{t("offers.planNoRecent")}</Muted>
              )}
            </Panel>
          </>
        ) : d?.enabled ? (
          d.plans.length ? (
            <>
              {d.plans.map((p) => (
                <PlanCard key={p.id} plan={p} busy={buying === p.code} onBuy={() => void buy(p.code)} />
              ))}
              <Muted>{t("offers.planFinePrint")}</Muted>
            </>
          ) : (
            <Notice tone="grey">{t("offers.planNone")}</Notice>
          )
        ) : null}
      </StateView>
    </ScrollView>
  );
}
