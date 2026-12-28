import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { TOURISM_REQUEST_TEXT_VERSION } from "@docbook/i18n";
import type {
  TourismBookingChoices,
  TourismLinkedBooking,
  TourismRequest,
} from "@docbook/api-client";
import {
  ask,
  BookingPill,
  Box,
  Buttons,
  Fold,
  IconButton,
  Line,
  OptionFacts,
  OptionPrice,
  Problem,
  ProviderHead,
  Questions,
  RequestPill,
  RequestText,
  Tick,
  TripCard,
  useSend,
  useType,
} from "@/components/tourism";
import { ChipRow, Field } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { openDocbookHref } from "@/lib/routes";
import { colors } from "@/lib/theme";
import { day } from "@/lib/tourism";
import { useLoad } from "@/lib/use-load";

/** A linked booking in one of these leaves nothing booked. */
const FELL_THROUGH = ["CANCELLED", "EXPIRED", "NO_SHOW"];
export const OVER = [
  "REFUSED",
  "NOT_CHOSEN",
  "DECLINED",
  "WITHDRAWN",
  "CLOSED",
];

/** `act` is for the patient on an open trip; helpers read the same without buttons. */
export type RequestProps = {
  act: boolean;
  reload: () => Promise<unknown>;
  onShareRecords: () => void;
};

/** What the coordinator wants to ask, what providers answered and what was chosen. */
export function CareRequests({
  requests,
  bookings,
  paused,
  lastDay,
  ...props
}: RequestProps & {
  requests: TourismRequest[];
  bookings: TourismLinkedBooking[];
  paused: boolean;
  lastDay: string;
}) {
  const t = useT();
  const type = useType();
  const by = (...s: string[]) => requests.filter((r) => s.includes(r.status));
  const options = by("OPTION").filter((r) => r.option);
  const past = by(...OVER);
  return (
    <TripCard
      icon="paper-plane-outline"
      hue="teal"
      title={t("tourism.req.title")}
      hint={t("tourism.req.hint")}
    >
      {requests.length ? null : (
        <Text style={[type.body, { color: colors.muted }]}>
          {t("tourism.req.empty")}
        </Text>
      )}
      {by("AWAITING_APPROVAL").map((r) => (
        <ToApprove
          key={r.id}
          r={r}
          lastDay={lastDay}
          {...props}
          act={props.act && !paused}
        />
      ))}
      {by("QUESTION").map((r) => (
        <ToAnswer key={r.id} r={r} {...props} />
      ))}
      {by("CHOSEN").map((r) => (
        <Chosen
          key={r.id}
          r={r}
          bookings={bookings.filter(
            (b) => b.requestId === r.id && !FELL_THROUGH.includes(b.status),
          )}
          {...props}
        />
      ))}
      {options.length ? (
        <>
          <Text style={type.strong}>{t("tourism.req.compare")}</Text>
          <Line icon="information-circle-outline" hue="sky">
            {t("tourism.req.compareHint")}
          </Line>
          {options.map((r) => (
            <OptionCard key={r.id} r={r} {...props} />
          ))}
        </>
      ) : null}
      {by("SENT").map((r) => (
        <Box key={r.id}>
          <ProviderHead
            kind={r.kind}
            name={r.provider.name}
            city={r.provider.city}
          >
            <RequestPill
              status={r.status}
              label={r.visible ? undefined : t("tourism.req.status.over")}
            />
          </ProviderHead>
          <Questions questions={r.questions} />
          <SentText r={r} {...props} />
        </Box>
      ))}
      {past.length ? (
        <Fold label={`${t("tourism.req.past")} (${past.length})`}>
          {past.map((r) => (
            <ProviderHead
              key={r.id}
              kind={r.kind}
              name={r.provider.name}
              city={r.provider.city}
            >
              <RequestPill status={r.status} />
            </ProviderHead>
          ))}
        </Fold>
      ) : null}
    </TripCard>
  );
}

function RecordsHint({
  r,
  act,
  onShareRecords,
}: {
  r: TourismRequest;
  act: boolean;
  onShareRecords: () => void;
}) {
  const t = useT();
  if (!r.recordsWanted || !act) return null;
  return (
    <>
      <Line icon="document-lock-outline" hue="lavender">
        {t(
          r.recordsShared
            ? "tourism.req.recordsShared"
            : "tourism.req.recordsAsk",
        )}
      </Line>
      {r.recordsShared ? null : (
        <Buttons>
          <IconButton
            kind="plain"
            icon="globe-outline"
            label={t("tourism.consent.add")}
            onPress={onShareRecords}
          />
        </Buttons>
      )}
    </>
  );
}

/** The exact text, who gets it and until when, then the box to tick. */
function ToApprove({
  r,
  act,
  lastDay,
  reload,
  onShareRecords,
}: RequestProps & { r: TourismRequest; lastDay: string }) {
  const { t, locale } = useLocale();
  const type = useType();
  const { busy, error, send } = useSend(reload);
  const [agreed, setAgreed] = useState(false);
  const { name, active } = r.provider;
  async function approve() {
    const ok = await send(() =>
      api.approveTourismRequest(r.id, {
        textVersion: TOURISM_REQUEST_TEXT_VERSION,
        textLanguage: locale,
        confirmed: agreed,
      }),
    );
    if (!ok) setAgreed(false);
  }
  return (
    <Box hue="amber">
      <ProviderHead kind={r.kind} name={name} city={r.provider.city}>
        <RequestPill status={r.status} />
      </ProviderHead>
      {act ? <Text style={type.strong}>{t("tourism.req.toRead")}</Text> : null}
      <Box>
        <Text style={type.small}>{t("tourism.req.willSee")}</Text>
        <RequestText text={r} />
      </Box>
      {act && !active ? (
        <Text style={[type.body, { color: colors.muted }]}>
          {t("tourism.req.unavailable")}
        </Text>
      ) : null}
      {act && active ? (
        <Box filled>
          <Line icon="checkmark-circle-outline" hue="teal">
            {t(
              r.kind === "DOCTOR"
                ? "tourism.req.textDoctor"
                : "tourism.req.textClinic",
              { name },
            )}
          </Line>
          <Line icon="shield-checkmark-outline" hue="sky">
            {t("tourism.req.textOnly")}
          </Line>
          <Line icon="person-remove-outline" hue="lavender">
            {t("tourism.req.textNot")}
          </Line>
          <Line icon="time-outline" hue="amber">
            {t("tourism.req.textUntil", { date: day(lastDay) })}
          </Line>
          <Line icon="information-circle-outline" hue="peach">
            {t("tourism.req.textStop")}
          </Line>
          <Tick checked={agreed} onChange={setAgreed}>
            {t("tourism.req.agree", { name })}
          </Tick>
        </Box>
      ) : null}
      <RecordsHint r={r} act={act} onShareRecords={onShareRecords} />
      <Problem>{error}</Problem>
      {act ? (
        <Buttons>
          <IconButton
            kind="main"
            icon="paper-plane-outline"
            label={t("tourism.req.send")}
            disabled={busy || !agreed}
            onPress={() => void approve()}
          />
          <IconButton
            icon="ban-outline"
            label={t("tourism.req.dontSend")}
            disabled={busy}
            onPress={() => void send(() => api.refuseTourismRequest(r.id))}
          />
        </Buttons>
      ) : null}
    </Box>
  );
}

/** What was sent, to read again, and the way to take it back. */
function SentText({
  r,
  act,
  reload,
  onShareRecords,
}: RequestProps & { r: TourismRequest }) {
  const t = useT();
  const { busy, error, send } = useSend(reload);
  async function takeBack() {
    if (
      await ask(t, {
        title: t("tourism.req.takeBackTitle", { name: r.provider.name }),
        body: t("tourism.req.takeBackBody"),
        yes: t("tourism.takeBack"),
        danger: true,
      })
    ) {
      await send(() => api.takeBackTourismRequest(r.id));
    }
  }
  return (
    <View style={{ gap: 4 }}>
      <RecordsHint r={r} act={act} onShareRecords={onShareRecords} />
      <Fold label={t("tourism.req.willSee")}>
        <RequestText text={r} />
      </Fold>
      <Problem>{error}</Problem>
      {act ? (
        <Buttons>
          <IconButton
            kind="plain"
            icon="arrow-undo-outline"
            label={t("tourism.takeBack")}
            busy={busy}
            onPress={() => void takeBack()}
          />
        </Buttons>
      ) : null}
    </View>
  );
}

/** One question from a provider or partner, and the patient's answer. */
export function AnswerForm({
  name,
  question,
  act,
  busy,
  onSend,
}: {
  name: string;
  question: string;
  act: boolean;
  busy: boolean;
  onSend: (answer: string) => void;
}) {
  const t = useT();
  const type = useType();
  const [text, setText] = useState("");
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.small}>{t("tourism.req.asks", { name })}</Text>
      <Line icon="help-circle-outline" hue="peach">
        {question}
      </Line>
      {act ? (
        <>
          <Field
            accessibilityLabel={t("tourism.req.answer")}
            multiline
            maxLength={1000}
            value={text}
            onChangeText={setText}
            style={{ minHeight: 80, textAlignVertical: "top" }}
          />
          <Text style={type.small}>{t("tourism.req.answerHint")}</Text>
          <Buttons>
            <IconButton
              kind="main"
              icon="paper-plane-outline"
              label={t("tourism.req.sendAnswer")}
              disabled={busy || !text.trim()}
              onPress={() => onSend(text)}
            />
          </Buttons>
        </>
      ) : null}
    </View>
  );
}

function ToAnswer({ r, ...props }: RequestProps & { r: TourismRequest }) {
  const { busy, error, send } = useSend(props.reload);
  const open = r.questions.find((q) => q.answer === null);
  return (
    <Box hue="peach">
      <ProviderHead kind={r.kind} name={r.provider.name} city={r.provider.city}>
        <RequestPill status={r.status} />
      </ProviderHead>
      <Questions questions={r.questions.filter((q) => q !== open)} />
      {open ? (
        <AnswerForm
          key={open.id}
          name={r.provider.name}
          question={open.question}
          act={props.act}
          busy={busy}
          onSend={(answer) =>
            void send(() => api.answerTourismRequest(r.id, open.id, answer))
          }
        />
      ) : null}
      <Problem>{error}</Problem>
      <SentText r={r} {...props} />
    </Box>
  );
}

function OptionCard({ r, ...props }: RequestProps & { r: TourismRequest }) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(props.reload);
  const option = r.option!;
  const decide = (answer: "choose" | "decline") =>
    send(() => api.decideTourismRequest(r.id, answer, option.id));
  async function refuse() {
    if (
      await ask(t, {
        title: t("tourism.req.refuseTitle"),
        body: t("tourism.req.refuseBody"),
        yes: t("tourism.req.refuse"),
      })
    )
      await decide("decline");
  }
  return (
    <Box>
      <ProviderHead
        kind={r.kind}
        name={r.provider.name}
        city={r.provider.city}
      />
      <OptionPrice option={option} />
      <Text style={type.small}>{t("tourism.req.estimate")}</Text>
      <OptionFacts option={option} />
      <Questions questions={r.questions} />
      <Problem>{error}</Problem>
      {r.provider.active ? null : (
        <Text style={[type.body, { color: colors.muted }]}>
          {t("tourism.req.unavailable")}
        </Text>
      )}
      {props.act ? (
        <Buttons>
          <IconButton
            kind="main"
            icon="checkmark-outline"
            label={t("tourism.req.choose")}
            disabled={
              busy || option.expired || !r.visible || !r.provider.active
            }
            onPress={() => void decide("choose")}
          />
          <IconButton
            icon="close-outline"
            label={t("tourism.req.refuse")}
            disabled={busy}
            onPress={() => void refuse()}
          />
        </Buttons>
      ) : null}
      <SentText r={r} {...props} />
    </Box>
  );
}

function Chosen({
  r,
  bookings,
  ...props
}: RequestProps & { r: TourismRequest; bookings: TourismLinkedBooking[] }) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(props.reload);
  const { act } = props;
  const option = r.option;
  return (
    <Box hue="mint">
      <ProviderHead
        kind={r.kind}
        name={
          act
            ? t("tourism.req.chosen", { name: r.provider.name })
            : r.provider.name
        }
        city={r.provider.city}
      >
        <RequestPill status={r.status} />
      </ProviderHead>
      {option ? (
        <>
          <OptionPrice option={option} />
          <Text style={type.small}>{t("tourism.req.estimate")}</Text>
          <Fold label={t("tourism.details")}>
            <OptionFacts option={option} />
          </Fold>
        </>
      ) : null}
      {bookings.map((b) => (
        <View key={b.linkId} style={{ gap: 4 }}>
          <Line icon="calendar-outline" hue="mint">
            {formatIstShort(b.startsAt)}
          </Line>
          <BookingPill booking={b} />
        </View>
      ))}
      {bookings.length ? null : (
        <Line icon="information-circle-outline" hue="sky">
          {t(act ? "tourism.req.chosenHint" : "tourism.req.compareHint")}
        </Line>
      )}
      {act ? (
        <BookIt r={r} linked={bookings.length} reload={props.reload} />
      ) : null}
      <Problem>{error}</Problem>
      {act && option ? (
        <Buttons>
          <IconButton
            kind="plain"
            icon="arrow-undo-outline"
            label={t("tourism.req.undo")}
            busy={busy}
            onPress={() =>
              void send(() => api.decideTourismRequest(r.id, "undo", option.id))
            }
          />
        </Buttons>
      ) : null}
    </Box>
  );
}

/** The app's own booking screen for the provider, then the patient's booking there. */
function BookIt({
  r,
  linked,
  reload,
}: {
  r: TourismRequest;
  linked: number;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(reload);
  const { data } = useLoad<TourismBookingChoices>(
    () => api.getTourismBookingChoices(r.id),
    [r.id, linked],
  );
  const [page, setPage] = useState(0);
  if (!data) return null;
  const at = data.pages[page] ?? data.pages[0];
  function book(href: string) {
    if (href.startsWith("/book/")) router.push(href);
    else openDocbookHref(href.startsWith("/lab-tests") ? "/lab-tests" : href);
  }
  return (
    <>
      <Box>
        {at ? (
          <>
            {data.pages.length > 1 ? (
              <>
                <Text style={type.strong}>
                  {t(
                    r.kind === "LAB"
                      ? "tourism.req.bookTest"
                      : "tourism.req.bookDoctor",
                  )}
                </Text>
                <ChipRow
                  wrap
                  options={data.pages.map((p, i) => ({
                    value: i,
                    label: p.name,
                  }))}
                  value={page}
                  onChange={setPage}
                />
              </>
            ) : (
              <Text style={type.strong}>{at.name}</Text>
            )}
            <Buttons>
              <IconButton
                kind="main"
                icon="calendar-outline"
                label={t("tourism.req.bookWith")}
                onPress={() => book(at.href)}
              />
            </Buttons>
          </>
        ) : (
          <Line icon="information-circle-outline" muted>
            {t("tourism.req.noPages")}
          </Line>
        )}
      </Box>
      {linked && !data.bookings.length ? null : (
        <Box>
          <Text style={type.strong}>{t("tourism.req.addBooking")}</Text>
          {data.bookings.map((b) => (
            <View key={b.id} style={{ gap: 6 }}>
              <Line
                icon="calendar-outline"
                hue="mint"
              >{`${formatIstShort(b.startsAt)}\n${b.providerName}`}</Line>
              <BookingPill booking={b} />
              <Buttons>
                <IconButton
                  icon="add-outline"
                  label={t("tourism.req.add")}
                  disabled={busy}
                  onPress={() =>
                    void send(() => api.linkTourismBooking(r.id, b.id))
                  }
                />
              </Buttons>
            </View>
          ))}
          {data.bookings.length ? null : (
            <Text style={[type.body, { color: colors.muted }]}>
              {t("tourism.req.noBookings")}
            </Text>
          )}
        </Box>
      )}
      <Problem>{error}</Problem>
    </>
  );
}

/** Real bookings on the trip, with their status now. */
export function TripBookings({
  bookings,
  own,
  act,
  reload,
}: {
  bookings: TourismLinkedBooking[];
  own: boolean;
  act: boolean;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(reload);
  async function remove(id: string) {
    if (
      await ask(t, {
        title: t("tourism.req.removeTitle"),
        body: t("tourism.req.removeBody"),
        yes: t("tourism.req.remove"),
      })
    )
      await send(() => api.unlinkTourismBooking(id));
  }
  return (
    <TripCard
      icon="calendar-outline"
      hue="mint"
      title={t("tourism.req.bookings")}
      hint={t("tourism.req.bookingsHint")}
    >
      {bookings.map((b) => (
        <Box key={b.linkId}>
          <Line
            icon={b.kind === "lab" ? "flask-outline" : "medkit-outline"}
            hue={b.kind === "lab" ? "peach" : "teal"}
          >
            {b.providerName}
          </Line>
          <Text style={[type.small, { paddingLeft: 26 }]}>
            {[b.place, formatIstShort(b.startsAt)].filter(Boolean).join("\n")}
          </Text>
          <View style={{ paddingLeft: 26 }}>
            <BookingPill booking={b} />
          </View>
          {own ? (
            <Buttons>
              <IconButton
                kind="plain"
                icon="open-outline"
                label={t("tourism.req.openBooking")}
                onPress={() =>
                  router.push(
                    b.kind === "lab" ? "/my-lab-tests" : "/(app)/appointments",
                  )
                }
              />
              {act ? (
                <IconButton
                  kind="plain"
                  icon="trash-outline"
                  label={t("tourism.req.remove")}
                  disabled={busy}
                  onPress={() => void remove(b.linkId)}
                />
              ) : null}
            </Buttons>
          ) : null}
        </Box>
      ))}
      <Problem>{error}</Problem>
    </TripCard>
  );
}
