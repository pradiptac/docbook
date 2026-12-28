import { useCallback } from "react";
import { Text, View } from "react-native";
import type { TourismConsent, TourismOpening } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import {
  ask,
  Box,
  Buttons,
  Fold,
  IconButton,
  Line,
  Problem,
  TripCard,
  useSend,
  useType,
} from "@/components/tourism";
import { IconTile, Pill } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate, formatIstShort } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { day } from "@/lib/tourism";
import { useLoad } from "@/lib/use-load";

type Consent = TourismConsent & { openings?: TourismOpening[] };
const TONE = {
  active: "mint",
  on_hold: "amber",
  ended: "grey",
  stopped: "grey",
} as const;
const isLive = (c: Consent) => c.state === "active" || c.state === "on_hold";

/** Who can open which records, until when, and one button to stop each. */
function ConsentBox({
  c,
  reload,
}: {
  c: Consent;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(reload);
  const { name, kind } = c.recipient;
  async function stop() {
    if (
      await ask(t, {
        title: t("tourism.consent.stopTitle", { name }),
        body: t("tourism.consent.stopBody"),
        yes: t("tourism.consent.stop"),
        danger: true,
      })
    ) {
      await send(() => api.stopTourismSharing(c.id));
    }
  }
  return (
    <Box>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <IconTile
          icon={kind === "clinic" ? "business-outline" : "medkit-outline"}
          tone={kind === "clinic" ? "lavender" : "teal"}
          size={38}
        />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={type.strong}>{name}</Text>
          <Text style={type.small}>
            {t(`tourism.consent.purpose.${c.purpose}` as MessageKey)} ·{" "}
            {t("tourism.untilDate", { date: formatIstDate(c.expiresAt) })}
          </Text>
          <Pill
            tone={TONE[c.state]}
            label={t(`tourism.consent.state.${c.state}`)}
          />
        </View>
      </View>
      {c.state === "on_hold" ? (
        <Text style={type.small}>{t("tourism.consent.onHold")}</Text>
      ) : null}
      {c.records.map((r) => (
        <View key={r.id} style={{ gap: 1 }}>
          <Line icon="document-text-outline" hue="sky">
            {r.title}
          </Line>
          <Text style={[type.small, { paddingLeft: 26 }]}>
            {t(`engage.hKind_${r.kind}` as MessageKey)} · {day(r.recordDate)}
          </Text>
          {c.openings ? (
            <Opened list={c.openings.filter((o) => o.recordId === r.id)} />
          ) : null}
        </View>
      ))}
      {c.records.length ? null : (
        <Text style={type.small}>{t("tourism.consent.deleted")}</Text>
      )}
      <Problem>{error}</Problem>
      {isLive(c) ? (
        <Buttons>
          <IconButton
            icon="lock-closed-outline"
            label={t("tourism.consent.stop")}
            busy={busy}
            onPress={() => void stop()}
          />
        </Buttons>
      ) : null}
    </Box>
  );
}

/** The last time it was opened, and how many times before. */
function Opened({ list }: { list: TourismOpening[] }) {
  const t = useT();
  const type = useType();
  const last = list[0];
  return (
    <Text
      style={[
        type.small,
        { paddingLeft: 26 },
        last && { color: colors.primaryInk },
      ]}
    >
      {last
        ? t("tourism.consent.opened", {
            name: last.doctorName ?? t("tourism.consent.aDoctor"),
            date: formatIstShort(last.openedAt),
          })
        : t("tourism.consent.notOpened")}
      {list.length > 1
        ? ` · ${t("tourism.consent.moreOpenings", { n: list.length - 1 })}`
        : ""}
    </Text>
  );
}

/** On a trip: what is shared, what ended, and the web page that shares more. */
export function SharingCard({
  consents,
  onShare,
  reload,
}: {
  consents: Consent[];
  onShare: (() => void) | null;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const live = consents.filter(isLive);
  const past = consents.filter((c) => !isLive(c));
  return (
    <TripCard
      icon="lock-closed-outline"
      hue="lavender"
      title={t("tourism.consent.title")}
      hint={t("tourism.consent.hint")}
    >
      {live.length ? null : (
        <Text style={[type.body, { color: colors.muted }]}>
          {t("tourism.consent.empty")}
        </Text>
      )}
      {live.map((c) => (
        <ConsentBox key={c.id} c={c} reload={reload} />
      ))}
      {onShare ? (
        <Buttons>
          <IconButton
            icon="globe-outline"
            label={t("tourism.consent.add")}
            onPress={onShare}
          />
        </Buttons>
      ) : null}
      {past.length ? (
        <Fold label={`${t("tourism.consent.past")} (${past.length})`}>
          {past.map((c) => (
            <ConsentBox key={c.id} c={c} reload={reload} />
          ))}
        </Fold>
      ) : null}
    </TripCard>
  );
}

/**
 * Everything the person shares for travel care, on any trip. It also works
 * while medical tourism is switched off, so sharing can always be stopped.
 * Shows nothing when nothing is shared.
 */
export function LiveSharing() {
  const t = useT();
  const { data, reload } = useLoad(() => api.listMyTourismSharing(), []);
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  if (!data?.consents.length) return null;
  return (
    <TripCard
      icon="lock-closed-outline"
      hue="lavender"
      title={t("tourism.consent.liveTitle")}
      hint={t("tourism.consent.liveHint")}
    >
      {data.consents.map((c) => (
        <ConsentBox key={c.id} c={c} reload={refresh} />
      ))}
    </TripCard>
  );
}
