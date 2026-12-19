import { useState } from "react";
import { RefreshControl, ScrollView, Share, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiClientError, type ReferralSummary } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { Button, ErrorText, Field, Muted, Notice, Panel, Pill, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { formatCalendarDate, rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const KIND: Record<string, MessageKey> = {
  EARN: "offers.ledgerEarn",
  SPEND: "offers.ledgerSpend",
  EXPIRE: "offers.ledgerExpire",
  REVERSE: "offers.ledgerReverse",
};

const STATUS: Record<string, MessageKey> = {
  PENDING: "offers.invitePending",
  REWARDED: "offers.inviteRewarded",
  BLOCKED: "offers.inviteBlocked",
  REVERSED: "offers.inviteReversed",
};

const CLAIM_ERRORS: Record<string, MessageKey> = {
  SELF_REFERRAL: "offers.errSelfReferral",
  ALREADY_REFERRED: "offers.errAlreadyReferred",
  NOT_NEW: "offers.errNotNew",
  REFERRAL_NOT_FOUND: "offers.errReferralNotFound",
  VALIDATION_ERROR: "offers.errReferralNotFound",
};

const day = (iso: string) => formatCalendarDate(iso.slice(0, 10), { weekday: false });

/** Refer and earn: invite code with the share sheet, credit wallet and history. */
export default function ReferScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<ReferralSummary>(() => api.getReferral(), [], { fallback: t("offers.errGeneric") });
  const [claim, setClaim] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const d = data.data;
  const link = d?.invitePath ? `${API_BASE_URL.replace(/\/$/, "")}${d.invitePath}` : "";

  async function share() {
    if (!d?.code) return;
    const message = `${t("offers.shareText", { amount: rupees(d.creditPaise), code: d.code })} ${link}`;
    await Share.share({ message, title: t("offers.referTitle") }).catch(() => undefined);
  }

  async function submitClaim() {
    setClaiming(true);
    setClaimMsg(null);
    try {
      await api.claimReferral(claim.trim().toUpperCase());
      setClaimMsg({ ok: true, text: t("offers.claimDone") });
      await data.reload({ silent: true });
    } catch (err) {
      const key = err instanceof ApiClientError ? CLAIM_ERRORS[err.code] : undefined;
      setClaimMsg({ ok: false, text: key ? t(key) : handle(err, t("offers.errGeneric")) });
    } finally {
      setClaiming(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
    >
      <Stack.Screen options={{ title: t("offers.referTitle"), headerTitle: t("offers.referTitle") }} />
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{t("offers.referTitle")}</Text>
        {d ? <Muted>{d.enabled ? t("offers.referIntro", { amount: rupees(d.creditPaise) }) : t("offers.referOff")}</Muted> : null}
      </View>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            {d.enabled && d.code ? (
              <Panel style={{ gap: 12 }}>
                <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>{t("offers.yourCode")}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderStyle: "dashed",
                      borderColor: colors.primary,
                      backgroundColor: colors.primarySoft,
                      alignItems: "center",
                    }}
                  >
                    {/* Long-press to copy; the share sheet sends code and link together. */}
                    <Text selectable style={{ color: colors.primary, fontWeight: "700", fontSize: 22, letterSpacing: 4 }}>
                      {d.code}
                    </Text>
                  </View>
                </View>
                <Button label={t("offers.share")} onPress={() => void share()} />
                {(["offers.step1", "offers.step2", "offers.step3"] as const).map((k, i) => (
                  <View key={k} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>{i + 1}</Text>
                    </View>
                    <Text style={{ color: colors.ink, flex: 1 }}>{t(k, { amount: rupees(d.creditPaise), days: d.expiryDays })}</Text>
                  </View>
                ))}
                <Muted>
                  {d.combineWithCoupon ? t("offers.termsCombine", { days: d.expiryDays }) : t("offers.termsNoCombine", { days: d.expiryDays })}
                </Muted>
              </Panel>
            ) : null}

            <Panel style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Ionicons name="wallet-outline" size={22} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Muted>{t("offers.walletTitle")}</Muted>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{rupees(d.wallet.balancePaise)}</Text>
                </View>
              </View>
              {d.wallet.nextExpiry ? (
                <Muted>{t("offers.walletExpiry", { amount: rupees(d.wallet.nextExpiry.paise), date: day(d.wallet.nextExpiry.at) })}</Muted>
              ) : null}
              <Muted>{t("offers.walletHint")}</Muted>
              <Text style={{ color: colors.ink, fontWeight: "700", marginTop: 4 }}>{t("offers.ledgerTitle")}</Text>
              {d.wallet.ledger.length ? (
                d.wallet.ledger.map((e) => (
                  <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                    <View>
                      <Text style={{ color: colors.ink }}>{t(KIND[e.kind] ?? "offers.ledgerEarn")}</Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>{day(e.createdAt)}</Text>
                    </View>
                    <Text style={{ color: e.amountPaise >= 0 ? colors.primary : colors.muted, fontWeight: "600" }}>
                      {`${e.amountPaise >= 0 ? "+" : "−"}${rupees(Math.abs(e.amountPaise))}`}
                    </Text>
                  </View>
                ))
              ) : (
                <Muted>{t("offers.ledgerNone")}</Muted>
              )}
            </Panel>

            {d.canClaim ? (
              <Panel style={{ gap: 8 }}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("offers.claimTitle")}</Text>
                <Muted>{t("offers.claimHint")}</Muted>
                <Field
                  value={claim}
                  onChangeText={(v) => setClaim(v.toUpperCase())}
                  placeholder={t("offers.claimPlaceholder")}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={16}
                />
                <Button label={t("offers.apply")} onPress={() => void submitClaim()} loading={claiming} disabled={claim.trim().length < 4} />
                {claimMsg ? (
                  claimMsg.ok ? <Notice>{claimMsg.text}</Notice> : <ErrorText>{claimMsg.text}</ErrorText>
                ) : null}
              </Panel>
            ) : null}

            <Panel style={{ gap: 6 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("offers.friends")}</Text>
              <Muted>{t("offers.friendsCount", { invited: d.counts.invited, rewarded: d.counts.rewarded })}</Muted>
              {d.invites.length ? (
                d.invites.map((r) => (
                  <View key={r.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 }}>
                    <Text style={{ color: colors.ink }}>{r.name}</Text>
                    <Pill label={t(STATUS[r.status] ?? "offers.invitePending")} tone={r.status === "REWARDED" ? "teal" : "grey"} />
                  </View>
                ))
              ) : (
                <Muted>{t("offers.friendsNone")}</Muted>
              )}
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollView>
  );
}
