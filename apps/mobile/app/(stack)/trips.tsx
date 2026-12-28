import { useCallback } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { TourismInvitation, TourismMyCase } from "@docbook/api-client";
import {
  Box,
  Buttons,
  IconButton,
  Line,
  Problem,
  TripCard,
  TripNotices,
  TripStatusPill,
  useSend,
  useType,
} from "@/components/tourism";
import { LiveSharing } from "@/components/tourism-sharing";
import { TourismScreen, useTourism } from "@/components/tourism-state";
import { IconTile, Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { colors } from "@/lib/theme";
import { STATUS_LOOK, day, travelWindow, tripIsOpen } from "@/lib/tourism";

/** Travel for care: my trip requests, the ones I help with, and invitations to help. */
export default function TripsScreen() {
  const t = useT();
  const type = useType();
  const data = useTourism(async () => {
    const [{ cases }, { invitations }] = await Promise.all([
      api.listTourismCases(),
      api.listTourismInvitations(),
    ]);
    return { cases, invitations };
  }, []);
  const { reload } = data;
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  const start = (
    <Buttons>
      <IconButton
        kind="main"
        icon="add-outline"
        label={t("tourism.start")}
        onPress={() =>
          openWebPage("/patient/medical-tourism/new", t("tourism.newTitle"))
        }
      />
    </Buttons>
  );
  return (
    <TourismScreen
      title={t("tourism.title")}
      intro={t("tourism.intro")}
      data={data}
      gone={<LiveSharing />}
    >
      {({ cases, invitations }) => {
        const own = cases.filter((c) => c.myRole === "PATIENT");
        const helping = cases.filter((c) => c.myRole === "MEMBER");
        return (
          <>
            {invitations.length ? (
              <Invitations list={invitations} reload={refresh} />
            ) : null}
            {own.length ? (
              <>
                <Text style={type.title}>{t("tourism.yourRequests")}</Text>
                {own.map((c) => (
                  <TripRow key={c.id} c={c} />
                ))}
                {start}
              </>
            ) : null}
            {helping.length ? (
              <>
                <Text style={type.title}>{t("tourism.helping")}</Text>
                {helping.map((c) => (
                  <TripRow key={c.id} c={c} />
                ))}
              </>
            ) : null}
            <TripCard
              icon="airplane-outline"
              hue="sky"
              title={t(own.length ? "tourism.about" : "tourism.emptyTitle")}
              hint={own.length ? null : t("tourism.emptyHint")}
            >
              <Text style={type.strong}>{t("tourism.weDo")}</Text>
              {(["tourism.do1", "tourism.do2", "tourism.do3"] as const).map(
                (k) => (
                  <Line key={k} icon="checkmark-circle-outline" hue="mint">
                    {t(k)}
                  </Line>
                ),
              )}
              <Text style={type.strong}>{t("tourism.weDont")}</Text>
              {(
                ["tourism.dont1", "tourism.dont2", "tourism.dont3"] as const
              ).map((k) => (
                <Line key={k} icon="close-circle-outline" hue="rose">
                  {t(k)}
                </Line>
              ))}
              {own.length ? null : start}
            </TripCard>
            <TripNotices />
          </>
        );
      }}
    </TourismScreen>
  );
}

function TripRow({ c }: { c: TourismMyCase }) {
  const t = useT();
  const type = useType();
  const { hue, icon } = STATUS_LOOK[c.status];
  const open = tripIsOpen(c.status);
  // The standing texts speak to the patient.
  const step =
    (open && c.nextAction) ||
    (c.myRole === "PATIENT" ? t(`tourism.next.${c.status}`) : null);
  const due = open && c.nextAction ? c.nextActionDue : null;
  const when =
    travelWindow(t, c.travelFrom, c.travelTo) ??
    t("tourism.received", { date: formatIstDate(c.createdAt) });
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/trip/${encodeURIComponent(c.id)}`)}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Panel
        style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
      >
        <IconTile icon={icon} tone={hue} size={42} />
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={type.title}>
            {c.treatmentInterest ?? t("tourism.title")}
          </Text>
          <TripStatusPill status={c.status} />
          <Text
            style={type.small}
          >{`${c.reference} · ${c.destinationCity ?? t("tourism.cityUnsure")}\n${when}`}</Text>
          {step ? (
            <Line
              icon="arrow-forward-outline"
              hue="amber"
            >{`${step}${due ? ` (${t("tourism.untilDate", { date: day(due) })})` : ""}`}</Line>
          ) : null}
        </View>
        <Ionicons
          name="chevron-forward"
          size={16}
          color={colors.muted}
          style={{ marginTop: 12 }}
        />
      </Panel>
    </Pressable>
  );
}

const INVITE_ERRORS = { LIMIT_REACHED: "tourism.eTooManyHelpers" } as const;

function Invitations({
  list,
  reload,
}: {
  list: TourismInvitation[];
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(reload, INVITE_ERRORS);
  async function accept(id: string) {
    let caseId: string | null = null;
    const ok = await send(async () => {
      caseId = (await api.answerTourismInvitation(id, "accept")).caseId;
    });
    if (ok && caseId) router.push(`/trip/${encodeURIComponent(caseId)}`);
  }
  return (
    <TripCard
      icon="mail-open-outline"
      hue="amber"
      title={t("tourism.invitations")}
    >
      {list.map((i) => (
        <Box key={i.id}>
          <Text style={type.strong}>
            {t("tourism.inviteFrom", { name: i.patientName })}
          </Text>
          <Line icon="eye-outline" hue="sky">
            {t(i.seesDocuments ? "tourism.seesHealth" : "tourism.seesTravel")}
          </Line>
          <Buttons>
            <IconButton
              kind="main"
              icon="checkmark-outline"
              label={t("tourism.accept")}
              disabled={busy}
              onPress={() => void accept(i.id)}
            />
            <IconButton
              icon="close-outline"
              label={t("tourism.decline")}
              disabled={busy}
              onPress={() =>
                void send(() => api.answerTourismInvitation(i.id, "decline"))
              }
            />
          </Buttons>
        </Box>
      ))}
      <Problem>{error}</Problem>
    </TripCard>
  );
}
