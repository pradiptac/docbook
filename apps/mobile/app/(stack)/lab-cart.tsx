import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { LabMode, LabSlot, LabSuggestion, LabTestCard } from "@docbook/api-client";
import { OffersBox, type OfferChoice } from "@/components/offers-box";
import { Button, Chip, ErrorText, Field, Label, Muted, Notice, Panel, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { labCart, useLabCart } from "@/lib/lab-cart";
import { dayLabel, slotRange, turnaroundText } from "@/lib/labs";
import { payScreenHref } from "@/lib/payments";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

function todayIst() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function ModeOption({ selected, disabled, icon, title, hint, onPress }: {
  selected: boolean;
  disabled?: boolean;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: Boolean(disabled) }}
      style={{
        flexDirection: "row",
        gap: 10,
        padding: 12,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primarySoft : colors.panel,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 13 }}>{hint}</Text>
      </View>
      <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={20} color={selected ? colors.primary : colors.muted} />
    </Pressable>
  );
}

/** Patient: lab cart and checkout (one lab, home collection or lab visit, pay first). */
export default function LabCartScreen() {
  const t = useT();
  const { locale } = useLocale();
  const handle = useErrorHandler();
  const params = useLocalSearchParams<{ suggestion?: string }>();
  const suggestionToken = typeof params.suggestion === "string" ? params.suggestion : "";
  const cart = useLabCart();
  const [suggestion, setSuggestion] = useState<LabSuggestion | null>(null);
  const [mode, setMode] = useState<LabMode>("HOME");
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [pinState, setPinState] = useState<"idle" | "checking" | "ok" | "no" | "bad">("idle");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(todayIst);
  const [slot, setSlot] = useState("");
  const [offers, setOffers] = useState<OfferChoice>({ couponCode: null, useCredit: false, payablePaise: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idem = useRef(`m-lab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  // A doctor's suggestion fills the cart with their tests.
  useEffect(() => {
    if (!suggestionToken) return;
    let live = true;
    api
      .getLabSuggestion(suggestionToken)
      .then((s) => {
        if (!live) return;
        setSuggestion(s);
        if (s.testIds.length) labCart.replace({ labSlug: s.lab.slug, labName: s.lab.name, ids: s.testIds });
      })
      .catch(() => live && setError(t("labs.suggestionMissing")));
    return () => {
      live = false;
    };
  }, [suggestionToken, t]);

  const idsKey = cart.ids.join(",");
  const tests = useLoad<LabTestCard[]>(
    async () => {
      if (!idsKey) return [];
      const r = await api.getLabTestsByIds(idsKey.split(","));
      const order = idsKey.split(",");
      return [...r.results].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    },
    [idsKey],
    { fallback: t("labs.errGeneric") },
  );
  const list = tests.data ?? [];
  const homeOk = list.length > 0 && list.every((x) => x.homeCollection);
  const effectiveMode: LabMode = homeOk ? mode : "LAB_VISIT";

  const slots = useLoad<{ days: string[]; slots: LabSlot[] }>(
    () => (cart.labSlug && list.length ? api.getLabSlots({ clinicSlug: cart.labSlug, mode: effectiveMode, date }) : Promise.resolve({ days: [], slots: [] })),
    [cart.labSlug, effectiveMode, date, list.length],
    { fallback: t("labs.errGeneric") },
  );
  const slotList = slots.data?.slots ?? [];
  const chosen = slotList.some((s) => s.start === slot) ? slot : "";

  const target = useMemo(() => ({ kind: "lab_order" as const, testIds: cart.ids, mode: effectiveMode }), [cart.ids, effectiveMode]);

  async function checkPin() {
    const p = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(p)) {
      setPinState("bad");
      return;
    }
    setPinState("checking");
    try {
      const r = await api.checkLabPincode({ clinicSlug: cart.labSlug, pincode: p });
      setPinState(r.served ? "ok" : "no");
    } catch {
      setPinState("idle");
    }
  }

  async function pay() {
    setError(null);
    if (!chosen) return setError(t("labs.errPickSlot"));
    if (effectiveMode === "HOME") {
      if (address.trim().length < 8) return setError(t("labs.errAddress"));
      if (!/^[1-9]\d{5}$/.test(pincode.trim())) return setError(t("labs.errPincode"));
    }
    setBusy(true);
    try {
      const res = await api.createLabBooking({
        testIds: cart.ids,
        mode: effectiveMode,
        slotStart: chosen,
        idempotencyKey: `${idem.current}:${idsKey}:${effectiveMode}:${chosen}`,
        ...(effectiveMode === "HOME" ? { addressLine: address.trim(), pincode: pincode.trim() } : {}),
        ...(phone.trim() ? { contactPhone: phone.trim() } : {}),
        ...(suggestionToken ? { suggestionToken } : {}),
        ...(offers.couponCode ? { couponCode: offers.couponCode } : {}),
        ...(offers.useCredit ? { useCredit: true } : {}),
      });
      labCart.clear();
      const id = res.booking.id;
      if (res.checkout && res.checkout.payment.status !== "PAID") {
        if (res.checkout.order.provider === "sandbox") {
          await api.simulatePaymentCapture(res.checkout.payment.id);
          router.replace(`/lab-order/${encodeURIComponent(id)}?paid=1`);
        } else {
          router.replace(`/lab-order/${encodeURIComponent(id)}`);
          router.push(payScreenHref(res.checkout.payment.id));
        }
      } else {
        router.replace(`/lab-order/${encodeURIComponent(id)}`);
      }
    } catch (err) {
      setError(handle(err, t("labs.errGeneric")));
    } finally {
      setBusy(false);
    }
  }

  const days = slots.data?.days ?? [];
  const pinMsg =
    pinState === "ok" ? t("labs.pinOk") : pinState === "no" ? t("labs.pinNo") : pinState === "bad" ? t("labs.errPincode") : t("labs.pinHint");

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t("labs.cartTitle"), headerTitle: t("labs.cartTitle") }} />
      <Muted>{t("labs.cartIntro")}</Muted>
      {suggestion ? (
        <Notice icon="medkit-outline">
          {[t("labs.suggestedBy", { doctor: suggestion.doctorName }), suggestion.note, suggestion.unavailable ? t("labs.suggestionSomeGone", { n: suggestion.unavailable }) : null]
            .filter(Boolean)
            .join("\n")}
        </Notice>
      ) : null}
      {suggestion?.bookingId ? (
        <Button variant="ghost" label={t("labs.suggestionBooked")} onPress={() => router.replace(`/lab-order/${encodeURIComponent(suggestion.bookingId!)}`)} />
      ) : null}
      <StateView
        loading={tests.loading}
        error={tests.error}
        onRetry={() => void tests.reload()}
        empty={!cart.ids.length || (tests.data !== null && list.length === 0)}
        emptyText={t("labs.cartEmpty")}
        emptyAction={<Button label={t("labs.browseTests")} onPress={() => router.replace("/lab-tests")} />}
      >
        <Panel style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("labs.fromLab", { lab: cart.labName || list[0]?.lab.name || "" })}</Text>
          {list.map((x) => (
            <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontWeight: "600" }}>{x.name}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{turnaroundText(t, x.turnaroundHours)}</Text>
              </View>
              <Text style={{ color: colors.ink, fontWeight: "600" }}>{rupees(x.pricePaise)}</Text>
              <Pressable onPress={() => labCart.remove(x.id)} accessibilityRole="button" accessibilityLabel={t("labs.removeTest", { name: x.name })} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ))}
          <Button variant="ghost" compact label={t("labs.addMore")} onPress={() => router.push("/lab-tests")} />
        </Panel>

        <View style={{ gap: 8 }}>
          <Label>{t("labs.howSample")}</Label>
          <ModeOption
            selected={effectiveMode === "HOME"}
            disabled={!homeOk}
            icon="home-outline"
            title={t("labs.modeHome")}
            hint={homeOk ? t("labs.modeHomeHint") : t("labs.modeHomeOff")}
            onPress={() => setMode("HOME")}
          />
          <ModeOption
            selected={effectiveMode === "LAB_VISIT"}
            icon="business-outline"
            title={t("labs.modeVisit")}
            hint={t("labs.modeVisitHint")}
            onPress={() => setMode("LAB_VISIT")}
          />
        </View>

        {effectiveMode === "HOME" ? (
          <Panel style={{ gap: 8 }}>
            <Label>{t("labs.address")}</Label>
            <Field value={address} onChangeText={setAddress} placeholder={t("labs.addressPlaceholder")} multiline maxLength={300} />
            <Label>{t("labs.pincode")}</Label>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Field
                value={pincode}
                onChangeText={(v) => {
                  setPincode(v.replace(/\D/g, "").slice(0, 6));
                  setPinState("idle");
                }}
                keyboardType="number-pad"
                maxLength={6}
                style={{ flex: 1 }}
                accessibilityLabel={t("labs.pincode")}
              />
              <Button compact variant="ghost" label={t("labs.check")} loading={pinState === "checking"} onPress={() => void checkPin()} />
            </View>
            <Text style={{ color: pinState === "no" || pinState === "bad" ? colors.danger : pinState === "ok" ? colors.primary : colors.muted, fontSize: 13 }}>{pinMsg}</Text>
          </Panel>
        ) : (
          <Notice tone="grey" icon="business-outline">{t("labs.visitAt", { lab: cart.labName })}</Notice>
        )}

        <View style={{ gap: 6 }}>
          <Label>{t("labs.contactPhone")}</Label>
          <Field value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20} placeholder={t("labs.contactPhoneHint")} />
        </View>

        <View style={{ gap: 8 }}>
          <Label>{effectiveMode === "HOME" ? t("labs.whenHome") : t("labs.whenVisit")}</Label>
          {days.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {days.map((d) => (
                <Chip key={d} label={dayLabel(d, locale)} selected={d === date} onPress={() => setDate(d)} />
              ))}
            </View>
          ) : null}
          <StateView loading={slots.loading} error={slots.error} onRetry={() => void slots.reload()} empty={!slotList.length} emptyText={t("labs.noSlots")}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {slotList.map((s) => (
                <Chip
                  key={s.start}
                  label={`${slotRange(s.start, s.end, locale)} · ${t("labs.spotsLeft", { n: s.left })}`}
                  selected={s.start === chosen}
                  onPress={() => setSlot(s.start)}
                />
              ))}
            </View>
          </StateView>
        </View>

        <OffersBox target={target} onChange={setOffers} labels={{ list: t("labs.testsTotal"), extra: t("labs.collectionFee") }} />
        <ErrorText>{error}</ErrorText>
        <Button
          label={t("labs.payAndBook", { amount: rupees(offers.payablePaise ?? list.reduce((sum, x) => sum + x.pricePaise, 0)) })}
          onPress={() => void pay()}
          loading={busy}
        />
        <Muted>{t("labs.cancelNote")}</Muted>
      </StateView>
    </ScrollScreen>
  );
}
