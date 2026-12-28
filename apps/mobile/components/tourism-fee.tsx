import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import type {
  TourismFee,
  TourismFeeOffer,
  TourismFeeStatus,
  TourismFeeView,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import {
  Buttons,
  Facts,
  IconButton,
  Line,
  Problem,
  Tick,
  TripCard,
  useSend,
  useType,
} from "@/components/tourism";
import { IconTile, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees, formatIstShort } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { payScreenHref } from "@/lib/payments";
import type { Hue } from "@/lib/theme";

const LOOK: Record<TourismFeeStatus, { icon: IconName; hue: Hue }> = {
  PAID: { icon: "checkmark-circle-outline", hue: "mint" },
  REFUND_ON_WAY: { icon: "arrow-undo-outline", hue: "sky" },
  REFUND_CHECK: { icon: "alert-circle-outline", hue: "amber" },
  PARTLY_REFUNDED: { icon: "arrow-undo-outline", hue: "lavender" },
  REFUNDED: { icon: "checkmark-done-outline", hue: "lavender" },
};

const STAGES = [
  {
    icon: "person-outline",
    hue: "mint",
    label: "tourism.fee.stageNew",
    share: "refundNewPct",
  },
  {
    icon: "map-outline",
    hue: "sky",
    label: "tourism.fee.stagePlanning",
    share: "refundPlanningPct",
  },
  {
    icon: "calendar-outline",
    hue: "peach",
    label: "tourism.fee.stageConfirmed",
    share: "refundConfirmedPct",
  },
] as const satisfies readonly {
  icon: IconName;
  hue: Hue;
  label: MessageKey;
  share: string;
}[];

/** What comes back at each stage, in rupees and percent. */
function RefundRules({ of }: { of: TourismFeeOffer | TourismFee }) {
  const t = useT();
  const type = useType();
  return (
    <View style={{ gap: 8 }}>
      <Text style={[type.body, { fontWeight: "600" }]}>
        {t("tourism.fee.refundTitle")}
      </Text>
      {STAGES.map(({ icon, hue, label, share }) => (
        <View
          key={share}
          style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <IconTile icon={icon} tone={hue} size={28} />
          <Text style={[type.body, { flex: 1 }]}>{t(label)}</Text>
          <Text style={[type.body, { fontWeight: "600" }]}>
            {rupees(Math.floor((of.totalPaise * of[share]) / 100))}
          </Text>
          <Text style={type.small}>{of[share]}%</Text>
        </View>
      ))}
    </View>
  );
}

function amounts(
  t: ReturnType<typeof useT>,
  of: TourismFeeOffer | TourismFee,
): { icon: IconName; hue: Hue; label: string; value: string }[] {
  return [
    {
      icon: "cash-outline",
      hue: "mint",
      label: t("tourism.fee.price"),
      value: rupees(of.feePaise),
    },
    ...(of.gstPaise
      ? [
          {
            icon: "receipt-outline" as const,
            hue: "amber" as const,
            label: t("tourism.fee.gst", { rate: of.gstRateBps / 100 }),
            value: rupees(of.gstPaise),
          },
        ]
      : []),
  ];
}

function Offer({
  caseId,
  offer,
  reload,
}: {
  caseId: string;
  offer: TourismFeeOffer;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [agreed, setAgreed] = useState(false);
  const { busy, error, send } = useSend(reload);

  async function pay() {
    await send(async () => {
      const p = await api.startTourismFee(caseId, {
        key: offer.key,
        textVersion: offer.textVersion,
        textLanguage: locale,
        confirmed: agreed,
      });
      // Local and test servers: nothing to open, as for visits.
      if (p.provider === "sandbox")
        await api.simulatePaymentCapture(p.paymentId);
      else
        router.push(
          `${payScreenHref(p.paymentId)}?trip=${encodeURIComponent(caseId)}`,
        );
    });
    setAgreed(false);
  }

  return (
    <TripCard
      icon="wallet-outline"
      hue="mint"
      title={t("tourism.fee.title")}
      hint={rupees(offer.totalPaise)}
    >
      <Line icon="information-circle-outline" hue="sky">
        {t("tourism.fee.textWhat")}
      </Line>
      <Line icon="information-circle-outline" hue="sky">
        {t("tourism.fee.textChoice")}
      </Line>
      {offer.gstPaise ? <Facts rows={amounts(t, offer)} /> : null}
      <RefundRules of={offer} />
      <Line icon="information-circle-outline" hue="sky">
        {t("tourism.fee.textTeam")}
      </Line>
      <Line icon="information-circle-outline" hue="sky">
        {t("tourism.fee.textClosed")}
      </Line>
      <Tick checked={agreed} onChange={setAgreed}>
        {t("tourism.fee.agree")}
      </Tick>
      <Problem>{error}</Problem>
      <Buttons>
        <IconButton
          kind="main"
          icon="card-outline"
          label={t("tourism.fee.pay", { amount: rupees(offer.totalPaise) })}
          busy={busy}
          disabled={!agreed}
          onPress={() => void pay()}
        />
      </Buttons>
    </TripCard>
  );
}

function PaidFee({ fee, rules }: { fee: TourismFee; rules: boolean }) {
  const t = useT();
  const look = LOOK[fee.status];
  return (
    <TripCard
      icon="wallet-outline"
      hue="mint"
      title={t("tourism.fee.title")}
      hint={rupees(fee.totalPaise)}
    >
      <Line icon={look.icon} hue={look.hue}>
        {t(`tourism.fee.status.${fee.status}`)}
      </Line>
      <Facts
        rows={[
          ...amounts(t, fee),
          ...(fee.refundedPaise
            ? [
                {
                  icon: "arrow-undo-outline" as const,
                  hue: "lavender" as const,
                  label: t("tourism.fee.back"),
                  value: rupees(fee.refundedPaise),
                },
              ]
            : []),
          ...(fee.paidAt
            ? [
                {
                  icon: "calendar-outline" as const,
                  hue: "sky" as const,
                  label: t("tourism.fee.status.PAID"),
                  value: formatIstShort(fee.paidAt),
                },
              ]
            : []),
        ]}
      />
      {rules ? <RefundRules of={fee} /> : null}
      {fee.invoiceId ? (
        <Buttons>
          <IconButton
            icon="document-text-outline"
            label={t("tourism.fee.receipt")}
            onPress={() => router.push("/invoices")}
          />
        </Buttons>
      ) : null}
    </TripCard>
  );
}

/** For the patient. Nothing while no fee is asked and none was paid. */
export function FeeCards({
  caseId,
  view,
  reload,
}: {
  caseId: string;
  view: TourismFeeView;
  reload: () => Promise<unknown>;
}) {
  return (
    <>
      {view.offer ? (
        <Offer caseId={caseId} offer={view.offer} reload={reload} />
      ) : null}
      {view.fees.map((f) => (
        <PaidFee
          key={f.id}
          fee={f}
          rules={f.status === "PAID" && view.cancelRefundPaise !== null}
        />
      ))}
    </>
  );
}
