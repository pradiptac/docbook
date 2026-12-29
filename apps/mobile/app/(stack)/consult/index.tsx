import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiClientError, type ConsultOption, type ConsultOptions, type MyCarePlan } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { Button, ErrorText, Field, Label, Muted, Notice, StateView, ToggleRow } from "@/components/ui";
import { OffersBox, type OfferChoice } from "@/components/offers-box";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { payScreenHref } from "@/lib/payments";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const keyOf = (o: ConsultOption) => `${o.kind}:${o.slug}`;
const price = (p: number) => (p > 0 ? rupees(p) : "Free");

const PLAN_ERRORS: Record<string, MessageKey> = {
  CARE_PLAN_DAY_LIMIT: "offers.planLimitDay",
  CARE_PLAN_MONTH_LIMIT: "offers.planLimitMonth",
  CARE_PLAN_NOT_COVERED: "offers.planNotForTopic",
  CARE_PLAN_MEMBER_NOT_COVERED: "offers.planNotForMember",
};

/** "Consult now": pick a concern, describe it, pay, then wait in the room. */
export default function ConsultNowScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<ConsultOptions>(() => api.listConsultOptions(), [], { fallback: "Could not load consult options." });
  const [picked, setPicked] = useState<string | null>(null);
  const [symptoms, setSymptoms] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const idem = useRef<string | null>(null);
  const [plan, setPlan] = useState<MyCarePlan["subscription"]>(null);
  const [planOn, setPlanOn] = useState(true);
  const [offer, setOffer] = useState<OfferChoice>({ couponCode: null, useCredit: false, payablePaise: null });
  const options = data.data?.options ?? [];
  const choice = options.find((o) => keyOf(o) === picked) ?? null;

  // A live care plan makes covered consults free; no plan (or feature off) → null.
  useEffect(() => {
    let live = true;
    api
      .getMyCarePlan()
      .then((p) => {
        if (live) setPlan(p.enabled ? p.subscription : null);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const planTopicOk = Boolean(plan && choice && (plan.plan.specialities.length === 0 || plan.plan.specialities.includes(choice.speciality.name)));
  const planLeft = plan ? Math.min(plan.usage.monthLeft, plan.usage.dayLeft) : 0;
  const planUsable = Boolean(choice && choice.feePaise > 0 && planTopicOk && planLeft > 0);
  const usePlan = planUsable && planOn;
  const concerns = options.filter((o) => o.kind === "concern");
  const specialities = options.filter((o) => o.kind === "speciality");

  async function start() {
    if (!choice) return;
    setBusy(true);
    setError(null);
    idem.current ??= `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      const res = await api.createConsult({
        ...(choice.kind === "concern" ? { concernSlug: choice.slug } : { specialitySlug: choice.slug }),
        symptoms: symptoms.trim() || undefined,
        idempotencyKey: idem.current,
        ...(usePlan ? { useCarePlan: true } : { couponCode: offer.couponCode, useCredit: offer.useCredit || undefined }),
      });
      const id = res.consult.id;
      if (res.checkout && res.checkout.payment.status !== "PAID") {
        if (res.checkout.order.provider === "sandbox") {
          await api.simulatePaymentCapture(res.checkout.payment.id);
        } else {
          router.replace(payScreenHref(res.checkout.payment.id));
          return;
        }
      }
      router.replace(`/consult/${id}`);
    } catch (err) {
      idem.current = null;
      if (err instanceof ApiClientError && PLAN_ERRORS[err.code]) {
        setError(t(PLAN_ERRORS[err.code]!));
      } else if (err instanceof ApiClientError && err.code === "CONSULT_ALREADY_OPEN") {
        setOpenId(typeof err.details?.consultId === "string" ? err.details.consultId : null);
        setError(t("consult.alreadyOpen"));
      } else {
        setError(handle(err, t("consult.sendFailed")));
      }
    } finally {
      setBusy(false);
    }
  }

  const tile = (o: ConsultOption) => {
    const on = keyOf(o) === picked;
    return (
      <Pressable
        key={keyOf(o)}
        onPress={() => setPicked(keyOf(o))}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        style={({ pressed }) => ({
          width: "48%",
          flexGrow: 1,
          gap: 6,
          padding: 12,
          borderRadius: 14,
          borderWidth: on ? 2 : 1,
          borderColor: on ? colors.primary : colors.border,
          backgroundColor: pressed || on ? colors.primarySoft : colors.panel,
        })}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Ionicons name="medkit-outline" size={18} color={colors.primary} />
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 13 }}>{price(o.feePaise)}</Text>
        </View>
        <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }}>{o.name}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{o.speciality.name}</Text>
      </Pressable>
    );
  };

  const d = data.data;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}>
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{t("consult.landingTitle")}</Text>
        <Muted>{t("consult.landingSubtitle")}</Muted>
        {d ? (
          <Text style={{ color: d.doctorsOnline ? colors.primary : colors.muted, fontWeight: "600" }}>
            {d.doctorsOnline ? t("consult.doctorsOnline", { n: d.doctorsOnline }) : t("consult.noneOnline")}
          </Text>
        ) : null}
      </View>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()} empty={Boolean(d && options.length === 0)}>
        {d ? (
          <>
            {!d.enabled ? <Notice tone="amber">{t("consult.noneOnline")}</Notice> : null}
            {concerns.length ? (
              <>
                <Label>{t("consult.pickConcern")}</Label>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{concerns.map(tile)}</View>
              </>
            ) : null}
            <Label>{t("consult.pickSpeciality")}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{specialities.map(tile)}</View>
            <Label>{t("consult.describe")}</Label>
            <Field value={symptoms} onChangeText={setSymptoms} placeholder={t("consult.describePlaceholder")} multiline maxLength={500} />
            {plan && choice && choice.feePaise > 0 ? (
              <ToggleRow
                label={t("offers.useMyPlan", { n: plan.usage.monthLeft })}
                hint={
                  !planTopicOk
                    ? t("offers.planNotForTopic")
                    : plan.usage.dayLeft <= 0
                      ? t("offers.planLimitDay")
                      : plan.usage.monthLeft <= 0
                        ? t("offers.planLimitMonth")
                        : `${plan.plan.name} · ${t("offers.planCovers")}`
                }
                value={usePlan}
                onChange={setPlanOn}
                disabled={!planUsable}
              />
            ) : null}
            {choice && choice.feePaise > 0 && !usePlan ? (
              <OffersBox
                target={{ kind: "instant_consult", ...(choice.kind === "concern" ? { concernSlug: choice.slug } : { specialitySlug: choice.slug }) }}
                onChange={setOffer}
              />
            ) : null}
            <Notice icon="shield-checkmark-outline">{t(choice?.feePaise === 0 ? "consult.step2Free" : "consult.step2", { min: d.acceptTimeoutMin })}</Notice>
            <ErrorText>{error}</ErrorText>
            {openId ? <Button label={t("consult.openIt")} variant="ghost" onPress={() => router.replace(`/consult/${openId}`)} /> : null}
            <Button
              label={
                !choice
                  ? t("consult.topic")
                  : usePlan
                    ? t("offers.startWithPlan")
                    : choice.feePaise > 0
                      ? t("consult.payAndStart", { price: price(offer.payablePaise ?? choice.feePaise) })
                      : t("consult.startFree")
              }
              disabled={!choice || !d.enabled}
              loading={busy}
              onPress={() => void start()}
            />
            <Muted>{t("consult.emergency")}</Muted>
          </>
        ) : null}
      </StateView>
    </ScrollView>
  );
}
