import { useEffect, useRef, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { OfferQuote } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { Field } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";

export type OfferTarget =
  | { kind: "appointment"; appointmentId?: string; doctorSlug?: string; feePaise?: number | null }
  | { kind: "instant_consult"; concernSlug?: string; specialitySlug?: string }
  | { kind: "lab_order"; testIds: string[]; mode: "HOME" | "LAB_VISIT" };

export type OfferChoice = { couponCode: string | null; useCredit: boolean; payablePaise: number | null };

const ERROR_KEYS: Record<string, MessageKey> = {
  COUPON_NOT_FOUND: "offers.errNotFound",
  COUPON_EXPIRED: "offers.errExpired",
  COUPON_NOT_STARTED: "offers.errNotStarted",
  COUPON_NOT_APPLICABLE: "offers.errNotApplicable",
  COUPON_LIMIT_REACHED: "offers.errLimit",
  COUPON_USER_LIMIT: "offers.errUserLimit",
  COUPON_FIRST_VISIT_ONLY: "offers.errFirstVisit",
  VALIDATION_ERROR: "offers.errNotFound",
};

/**
 * Coupon code and referral credit at checkout. The server prices it (fee,
 * discount, credit, GST) and checks it again when the order is made.
 */
export function OffersBox({
  target,
  onChange,
  labels,
}: {
  target: OfferTarget;
  onChange: (c: OfferChoice) => void;
  /** Names for the price lines when they aren't a visit fee (e.g. lab tests). */
  labels?: { list?: string; extra?: string };
}) {
  const t = useT();
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [useCredit, setUseCredit] = useState(false);
  const [quote, setQuote] = useState<OfferQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const targetKey = JSON.stringify(target);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  async function fetchQuote(nextCode: string | null, credit: boolean) {
    const mine = ++seq.current;
    setBusy(true);
    try {
      const tgt = JSON.parse(targetKey) as OfferTarget;
      const q =
        tgt.kind === "lab_order"
          ? await api.quoteLabOrder({ testIds: tgt.testIds, mode: tgt.mode, couponCode: nextCode, useCredit: credit })
          : await api.quoteOffers({ ...tgt, couponCode: nextCode, useCredit: credit });
      if (mine !== seq.current) return null;
      setQuote(q);
      return q;
    } catch {
      return null;
    } finally {
      if (mine === seq.current) setBusy(false);
    }
  }

  useEffect(() => {
    let live = true;
    void (async () => {
      const q = await fetchQuote(applied, useCredit);
      if (!live || !q) return;
      if (applied && !q.ok) setApplied(null);
      onChangeRef.current({ couponCode: q.ok ? applied : null, useCredit, payablePaise: q.payablePaise });
    })();
    return () => {
      live = false;
    };
  }, [targetKey, applied, useCredit]);

  async function apply() {
    const c = code.trim().toUpperCase();
    if (!c) return;
    setError(null);
    const q = await fetchQuote(c, useCredit);
    if (!q) {
      setError(t("offers.errGeneric"));
      return;
    }
    if (!q.ok) {
      const key = q.error ? ERROR_KEYS[q.error.code] : undefined;
      setError(key ? t(key) : (q.error?.message ?? t("offers.errGeneric")));
      return;
    }
    setApplied(c);
    setCode("");
  }

  const balance = quote?.creditBalancePaise ?? 0;
  const line = (label: string, value: string, strong = false, tint?: string) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ color: strong ? colors.ink : colors.muted, fontWeight: strong ? "700" : "400", fontSize: strong ? 15 : 13 }}>{label}</Text>
      <Text style={{ color: tint ?? (strong ? colors.ink : colors.muted), fontWeight: strong ? "700" : "500", fontSize: strong ? 15 : 13 }}>{value}</Text>
    </View>
  );

  return (
    <View style={{ gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.panel }}>
      {applied ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.primarySoft }}>
          <Ionicons name="pricetag-outline" size={16} color={colors.primary} />
          <Text style={{ flex: 1, color: colors.primary, fontWeight: "600" }}>
            {t("offers.couponApplied", { code: applied, amount: rupees(quote?.discountPaise ?? 0) })}
          </Text>
          <Pressable onPress={() => setApplied(null)} accessibilityRole="button" accessibilityLabel={t("offers.remove")} hitSlop={8}>
            <Ionicons name="close" size={18} color={colors.primary} />
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>{t("offers.couponLabel")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              value={code}
              onChangeText={(v) => setCode(v.toUpperCase())}
              placeholder={t("offers.couponPlaceholder")}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={24}
              style={{ flex: 1 }}
            />
            <Pressable
              onPress={() => void apply()}
              disabled={busy || !code.trim()}
              accessibilityRole="button"
              style={{
                paddingHorizontal: 16,
                justifyContent: "center",
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.primary,
                opacity: busy || !code.trim() ? 0.5 : 1,
              }}
            >
              <Text style={{ color: colors.primary, fontWeight: "700" }}>{t("offers.apply")}</Text>
            </Pressable>
          </View>
          {error ? <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text> : null}
        </View>
      )}
      {balance > 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Ionicons name="wallet-outline" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontSize: 14 }}>{t("offers.useCredit", { amount: rupees(balance) })}</Text>
            {quote?.creditBlockedByCoupon ? <Text style={{ color: colors.muted, fontSize: 12 }}>{t("offers.creditNoCombine")}</Text> : null}
          </View>
          <Switch
            value={useCredit}
            onValueChange={setUseCredit}
            disabled={Boolean(applied && quote && !quote.combineAllowed)}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor="#fff"
            accessibilityLabel={t("offers.useCredit", { amount: rupees(balance) })}
          />
        </View>
      ) : null}
      {quote && (quote.discountPaise > 0 || quote.creditPaise > 0) ? (
        <View style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
          {line(labels?.list ?? t("offers.fee"), rupees(quote.listPaise))}
          {quote.extraPaise > 0 ? line(labels?.extra ?? t("offers.platformFee"), rupees(quote.extraPaise)) : null}
          {quote.discountPaise > 0 ? line(t("offers.discount"), `−${rupees(quote.discountPaise)}`, false, colors.primary) : null}
          {quote.creditPaise > 0 ? line(t("offers.creditUsed"), `−${rupees(quote.creditPaise)}`, false, colors.primary) : null}
          {line(t("offers.youPay"), rupees(quote.payablePaise), true)}
          {quote.taxPaise > 0 ? <Text style={{ color: colors.muted, fontSize: 11, textAlign: "right" }}>{t("offers.inclGst", { amount: rupees(quote.taxPaise) })}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}
