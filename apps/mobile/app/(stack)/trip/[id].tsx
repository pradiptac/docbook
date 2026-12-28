import { useCallback } from "react";
import { Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  TourismCase,
  TourismEvent,
  TourismStatus,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import {
  ask,
  Box,
  Buttons,
  Facts,
  Fold,
  IconButton,
  Line,
  Problem,
  TripCard,
  TripNotices,
  TripStatusPill,
  useSend,
  useType,
} from "@/components/tourism";
import { CareRequests, TripBookings } from "@/components/tourism-care";
import { FeeCards } from "@/components/tourism-fee";
import { PlanList } from "@/components/tourism-plan";
import { SharingCard } from "@/components/tourism-sharing";
import { TourismScreen, useTourism } from "@/components/tourism-state";
import { TravelRequests } from "@/components/tourism-travel";
import { Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees, formatIstShort } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { colors, hues } from "@/lib/theme";
import {
  STATUS_LOOK,
  TRIP_PATH,
  countryName,
  day,
  languageName,
  travelWindow,
  tripIsOpen,
} from "@/lib/tourism";
import { webScreenHref } from "@/lib/web-session";

/** How many plan entries the trip page shows before "Trip plan" opens the rest. */
const PLAN_PREVIEW = 3;

/** One trip request: where it stands, what waits for an answer, bookings, plan, sharing and what happened. */
export default function TripScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? "");
  const t = useT();
  const type = useType();
  const data = useTourism(async () => {
    const { case: c } = await api.getTourismCase(id);
    if (c.myRole === "COORDINATOR" || c.myRole === "OPS") return null;
    const [care, travel, plan, sharing, fee] = await Promise.all([
      api.listTourismRequests(id),
      api.listTourismPartnerRequests(id),
      api.getTourismPlan(id),
      c.myRole === "PATIENT" ? api.listTourismConsents(id) : null,
      // The trip is worth showing without it.
      c.myRole === "PATIENT"
        ? api.getTourismFee(id).then(
            (r) => r.fee,
            () => null,
          )
        : null,
    ]);
    return { c, care, travel, plan, fee, consents: sharing?.consents ?? [] };
  }, [id]);
  const { reload } = data;
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  const web = (page: string, title: MessageKey) =>
    openWebPage(
      `/patient/medical-tourism/${encodeURIComponent(id)}${page}`,
      t(title),
    );

  // Staff work at the desk, which is a web page.
  if (data.data === null && !data.loading && !data.error)
    return (
      <Redirect
        href={webScreenHref(
          `/coordinator/tourism/${encodeURIComponent(id)}`,
          t("tourism.deskNav"),
        )}
      />
    );

  return (
    <TourismScreen title={t("tourism.title")} data={data}>
      {(d) => {
        if (!d) return null;
        const { c, care, travel, plan, fee, consents } = d;
        const own = c.myRole === "PATIENT";
        const open = tripIsOpen(c.status);
        const act = own && open;
        const paused = c.status === "PAUSED";
        const next = open && c.nextAction ? c.nextAction : null;
        return (
          <>
            <View style={{ gap: 6 }}>
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.ink,
                  fontWeight: "700",
                  fontSize: 22,
                  lineHeight: 29,
                }}
              >
                {c.treatmentInterest ?? t("tourism.helpingTitle")}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <TripStatusPill status={c.status} />
                <Text style={type.small}>{c.reference}</Text>
              </View>
            </View>
            {own ? null : (
              <Box filled hue="sky">
                <Line icon="people-outline" hue="sky">
                  {t(
                    c.summary !== null || c.treatmentInterest
                      ? "tourism.memberHealth"
                      : "tourism.memberIntro",
                  )}
                </Line>
              </Box>
            )}
            <Steps c={c} />
            {own || next ? (
              <TripCard
                icon="arrow-forward-outline"
                hue="amber"
                title={t("tourism.nextStep")}
              >
                <Text style={type.body}>
                  {next ?? t(`tourism.next.${c.status}`)}
                </Text>
                {next && c.nextActionDue ? (
                  <Text style={type.small}>
                    {t("tourism.untilDate", { date: day(c.nextActionDue) })}
                  </Text>
                ) : null}
              </TripCard>
            ) : null}
            {own ? (
              <TripCard
                icon="person-outline"
                hue="teal"
                title={t("tourism.coordinator")}
              >
                <Text style={type.body}>
                  {c.coordinatorName ?? t("tourism.noCoordinator")}
                </Text>
              </TripCard>
            ) : null}
            {own || care.requests.length ? (
              <CareRequests
                requests={care.requests}
                bookings={care.bookings}
                paused={paused}
                lastDay={care.lastDay}
                act={act}
                reload={refresh}
                onShareRecords={() =>
                  web("#share-records", "tourism.consent.add")
                }
              />
            ) : null}
            {care.bookings.length ? (
              <TripBookings
                bookings={care.bookings}
                own={own}
                act={own}
                reload={refresh}
              />
            ) : null}
            {travel.requests.length ? (
              <TravelRequests
                requests={travel.requests}
                paused={paused}
                needs={c.accessibilityNeeds}
                phone={c.contactPhone}
                lastDays={travel.lastDays}
                act={act}
                reload={refresh}
              />
            ) : null}
            {own || plan.entries.length ? (
              <TripCard
                icon="map-outline"
                hue="mint"
                title={t("tourism.plan.title")}
                hint={t("tourism.plan.hint")}
              >
                {plan.entries.length ? (
                  <PlanList entries={plan.entries.slice(0, PLAN_PREVIEW)} />
                ) : (
                  <Text style={[type.body, { color: colors.muted }]}>
                    {t("tourism.plan.empty")}
                  </Text>
                )}
                <Buttons>
                  {plan.entries.length > PLAN_PREVIEW ? (
                    <IconButton
                      icon="list-outline"
                      label={`${t("tourism.plan.title")} (${plan.entries.length})`}
                      onPress={() =>
                        router.push(`/trip-plan?id=${encodeURIComponent(id)}`)
                      }
                    />
                  ) : null}
                  {plan.canEdit ? (
                    <IconButton
                      icon="globe-outline"
                      label={t("tourism.plan.add")}
                      onPress={() => web("#trip-plan", "tourism.plan.title")}
                    />
                  ) : null}
                </Buttons>
              </TripCard>
            ) : null}
            {fee ? (
              <FeeCards caseId={c.id} view={fee} reload={refresh} />
            ) : null}
            <Details
              c={c}
              onEdit={act ? () => web("/edit", "tourism.editTitle") : null}
            />
            {own ? (
              <SharingCard
                consents={consents}
                onShare={
                  act
                    ? () => web("#share-records", "tourism.consent.add")
                    : null
                }
                reload={refresh}
              />
            ) : null}
            {own ? (
              <TripCard
                icon="people-outline"
                hue="rose"
                title={t("tourism.helpers")}
                hint={t("tourism.helpersHint")}
              >
                <Buttons>
                  <IconButton
                    icon="globe-outline"
                    label={t("tourism.helpers")}
                    onPress={() => web("#trip-helpers", "tourism.helpers")}
                  />
                </Buttons>
              </TripCard>
            ) : null}
            <Timeline c={c} own={own} />
            {act ? (
              <Actions
                c={c}
                feeBackPaise={fee?.cancelRefundPaise ?? null}
                reload={refresh}
              />
            ) : null}
            <TripNotices />
          </>
        );
      }}
    </TourismScreen>
  );
}

/** The usual path. A paused or cancelled trip stays where it was. */
function Steps({ c }: { c: TourismCase }) {
  const t = useT();
  const type = useType();
  const path: readonly TourismStatus[] = TRIP_PATH;
  let at: TourismStatus = c.status;
  if (c.status === "PAUSED") at = c.pausedFromStatus ?? "SUBMITTED";
  if (c.status === "CANCELLED") {
    // Where it had got to; a paused one goes back one more step.
    const moves = c.events
      .filter((e) => e.type === "status_changed")
      .map((e) => e.data as { from: TourismStatus });
    at =
      moves.reverse().find((m) => path.includes(m.from))?.from ?? "SUBMITTED";
  }
  const current = Math.max(path.indexOf(at), 0);
  const stopped = c.status === "PAUSED" || c.status === "CANCELLED";
  const label = stopped
    ? t(`tourism.status.${c.status}`)
    : `${t("tourism.stepOf", { n: current + 1, total: path.length })}: ${t(`tourism.status.${at}`)}`;
  return (
    <Panel
      style={{ gap: 10 }}
      accessible
      accessibilityLabel={`${t("tourism.progress")}. ${label}`}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {path.map((step, i) => {
          const { hue, icon } = STATUS_LOOK[step];
          const reached = i <= current || c.status === "CLOSED";
          return (
            <View
              key={step}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: reached ? hues[hue].soft : colors.greySoft,
                borderWidth: i === current && !stopped ? 2 : 0,
                borderColor: colors.primary,
              }}
            >
              <Ionicons
                name={icon}
                size={17}
                color={reached ? hues[hue].ink : colors.muted}
              />
            </View>
          );
        })}
      </View>
      <Text style={type.strong}>{label}</Text>
    </Panel>
  );
}

function Details({
  c,
  onEdit,
}: {
  c: TourismCase;
  onEdit: (() => void) | null;
}) {
  const { t, locale } = useLocale();
  const own = c.myRole === "PATIENT";
  // Helpers get neither these fields nor a hint that they exist.
  const health = own || c.treatmentInterest !== null || c.summary !== null;
  return (
    <TripCard
      icon="document-text-outline"
      hue="sky"
      title={t("tourism.details")}
    >
      <Facts
        rows={[
          ...(health
            ? [
                {
                  icon: "medkit-outline" as const,
                  label: t("tourism.dTreatment"),
                  value: c.treatmentInterest,
                },
              ]
            : []),
          {
            icon: "location-outline",
            hue: "rose",
            label: t("tourism.dCity"),
            value: c.destinationCity ?? t("tourism.cityUnsure"),
          },
          {
            icon: "calendar-outline",
            hue: "sky",
            label: t("tourism.dDates"),
            value: travelWindow(t, c.travelFrom, c.travelTo),
          },
          {
            icon: "people-outline",
            label: t("tourism.dTravellers"),
            value: c.partySize,
          },
          {
            icon: "language-outline",
            hue: "mint",
            label: t("tourism.dLanguage"),
            value: c.preferredLanguage && languageName(c.preferredLanguage),
          },
          {
            icon: "flag-outline",
            hue: "lavender",
            label: t("tourism.dCountry"),
            value: countryName(c.homeCountry, locale),
          },
          ...(own
            ? [
                {
                  icon: "call-outline" as const,
                  hue: "mint" as const,
                  label: t("tourism.fPhone"),
                  value: c.contactPhone,
                },
                {
                  icon: "mail-outline" as const,
                  hue: "sky" as const,
                  label: t("tourism.fEmail"),
                  value: c.contactEmail,
                },
              ]
            : []),
          ...(health
            ? [
                {
                  icon: "heart-outline" as const,
                  hue: "rose" as const,
                  label: t("tourism.dHealth"),
                  value: c.summary,
                },
                {
                  icon: "accessibility-outline" as const,
                  hue: "amber" as const,
                  label: t("tourism.fNeeds"),
                  value: c.accessibilityNeeds,
                },
              ]
            : []),
          ...(c.closureReason
            ? [
                {
                  icon: "chatbox-ellipses-outline" as const,
                  hue: "peach" as const,
                  label: t("tourism.reason"),
                  value: c.closureReason,
                },
              ]
            : []),
        ]}
      />
      {onEdit ? (
        <Buttons>
          <IconButton
            icon="globe-outline"
            label={t("tourism.edit")}
            onPress={onEdit}
          />
        </Buttons>
      ) : null}
    </TripCard>
  );
}

/** Done by a doctor, provider or partner, so not by "DoctorX team". */
const NOT_THE_TEAM =
  /^(member_.*|record_opened|request_asked|request_declined|option_sent|option_changed|option_withdrawn|partner_asked|partner_declined|partner_quote_sent|partner_quote_changed|partner_quote_withdrawn|partner_progress)$/;

const TIMELINE_PREVIEW = 4;

/** Newest first; the older ones open with a tap. */
function Timeline({ c, own }: { c: TourismCase; own: boolean }) {
  const t = useT();
  const newest = [...c.events].reverse();
  const older = newest.slice(TIMELINE_PREVIEW);
  return (
    <TripCard icon="time-outline" hue="lavender" title={t("tourism.timeline")}>
      {newest.slice(0, TIMELINE_PREVIEW).map((e) => (
        <Event key={e.id} e={e} own={own} />
      ))}
      {older.length ? (
        <Fold label={`${t("tourism.timeline")} (${newest.length})`}>
          {older.map((e) => (
            <Event key={e.id} e={e} own={own} />
          ))}
        </Fold>
      ) : null}
    </TripCard>
  );
}

function Event({ e, own }: { e: TourismEvent; own: boolean }) {
  const t = useT();
  const type = useType();
  const to =
    e.type === "status_changed" ? (e.data as { to: TourismStatus }).to : null;
  const label = to
    ? t("tourism.event.status_changed", { status: t(`tourism.status.${to}`) })
    : t(`tourism.event.${e.type}` as MessageKey, {
        name: e.doctorName ?? t("tourism.consent.aDoctor"),
      });
  const who =
    own && (e.byPatient || !NOT_THE_TEAM.test(e.type))
      ? t(e.byPatient ? "tourism.byYou" : "tourism.byTeam")
      : null;
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Ionicons
        name={to ? STATUS_LOOK[to].icon : "ellipse-outline"}
        size={16}
        color={to ? hues[STATUS_LOOK[to].hue].ink : colors.muted}
        style={{ marginTop: 2, width: 18, textAlign: "center" }}
      />
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{label}</Text>
        <Text style={type.small}>
          {[formatIstShort(e.createdAt), who].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </View>
  );
}

/** Pause, resume or cancel, as far as the server allows it now. */
function Actions({
  c,
  feeBackPaise,
  reload,
}: {
  c: TourismCase;
  /** What comes back of a paid coordination fee. Null: none was paid. */
  feeBackPaise: number | null;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const { busy, error, send } = useSend(reload);
  const back = c.pausedFromStatus;
  async function move(to: TourismStatus, kind: "pause" | "resume" | "cancel") {
    if (
      await ask(t, {
        title: t(`tourism.${kind}Title`),
        body: [
          t(`tourism.${kind}Body`),
          kind === "cancel" && feeBackPaise !== null
            ? feeBackPaise
              ? t("tourism.fee.cancelBack", { amount: rupees(feeBackPaise) })
              : t("tourism.fee.cancelNone")
            : null,
        ]
          .filter(Boolean)
          .join(" "),
        yes: t(`tourism.${kind}`),
        danger: kind === "cancel",
      })
    ) {
      await send(() => api.moveTourismCase(
          c.id,
          to,
          to === "CANCELLED" ? feeBackPaise : undefined,
        ),
      );
    }
  }
  return (
    <>
      <Buttons>
        {back && c.nextStatuses.includes(back) ? (
          <IconButton
            kind="main"
            icon="play-circle-outline"
            label={t("tourism.resume")}
            disabled={busy}
            onPress={() => void move(back, "resume")}
          />
        ) : null}
        {c.nextStatuses.includes("PAUSED") ? (
          <IconButton
            icon="pause-circle-outline"
            label={t("tourism.pause")}
            disabled={busy}
            onPress={() => void move("PAUSED", "pause")}
          />
        ) : null}
        {c.nextStatuses.includes("CANCELLED") ? (
          <IconButton
            kind="plain"
            icon="close-circle-outline"
            label={t("tourism.cancel")}
            disabled={busy}
            onPress={() => void move("CANCELLED", "cancel")}
          />
        ) : null}
      </Buttons>
      <Problem>{error}</Problem>
    </>
  );
}
