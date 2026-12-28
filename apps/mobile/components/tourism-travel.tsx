import { useState } from "react";
import { Text, View } from "react-native";
import {
  TOURISM_PARTNER_TEXT_VERSION,
  TOURISM_PHONE_TEXT_VERSION,
} from "@docbook/i18n";
import type { TourismPartnerRequest } from "@docbook/api-client";
import {
  ask,
  Box,
  Buttons,
  Fold,
  IconButton,
  Line,
  PartnerHead,
  PartnerPill,
  PartnerText,
  Problem,
  ProgressFacts,
  Questions,
  QuoteFacts,
  QuotePrice,
  Tick,
  TripCard,
  useSend,
  useType,
} from "@/components/tourism";
import { AnswerForm, OVER } from "@/components/tourism-care";
import { api } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { day } from "@/lib/tourism";

type R = TourismPartnerRequest;
type Props = { act: boolean; reload: () => Promise<unknown> };

/** Hotels, drivers and other partners. Helpers read the same without buttons. */
export function TravelRequests({
  requests,
  paused,
  needs,
  phone,
  lastDays,
  ...props
}: Props & {
  requests: R[];
  paused: boolean;
  /** The accessibility needs of the trip, to tick per request. */
  needs: string | null;
  phone: string | null;
  lastDays: Record<string, string>;
}) {
  const t = useT();
  const type = useType();
  const by = (...s: string[]) => requests.filter((r) => s.includes(r.status));
  const quotes = by("QUOTE").filter((r) => r.quote);
  const past = by(...OVER);
  return (
    <TripCard
      icon="briefcase-outline"
      hue="amber"
      title={t("tourism.partner.title")}
      hint={t("tourism.partner.hint")}
    >
      {by("AWAITING_APPROVAL").map((r) => (
        <ToApprove
          key={r.id}
          r={r}
          needs={needs}
          lastDay={lastDays[r.id] ?? ""}
          {...props}
          act={props.act && !paused}
        />
      ))}
      {by("QUESTION").map((r) => (
        <ToAnswer key={r.id} r={r} {...props} />
      ))}
      {by("CHOSEN").map((r) => (
        <Chosen key={r.id} r={r} phone={phone} {...props} />
      ))}
      {quotes.length ? (
        <>
          <Text style={type.strong}>{t("tourism.partner.compare")}</Text>
          <Line icon="information-circle-outline" hue="sky">
            {t("tourism.partner.compareHint")}
          </Line>
          {quotes.map((r) => (
            <QuoteCard key={r.id} r={r} {...props} />
          ))}
        </>
      ) : null}
      {by("SENT").map((r) => (
        <Box key={r.id}>
          <PartnerHead type={r.service} name={r.partner.name} city={r.city}>
            <PartnerPill r={r} />
          </PartnerHead>
          <Questions questions={r.questions} />
          <SentText r={r} {...props} />
        </Box>
      ))}
      {past.length ? (
        <Fold label={`${t("tourism.req.past")} (${past.length})`}>
          {past.map((r) => (
            <PartnerHead
              key={r.id}
              type={r.service}
              name={r.partner.name}
              city={r.city}
            >
              <PartnerPill r={r} />
            </PartnerHead>
          ))}
        </Fold>
      ) : null}
    </TripCard>
  );
}

const usePartnerName = (r: R) => {
  const t = useT();
  return r.partner.name ?? t(`tourism.partner.type.${r.service}`);
};

/** The exact text, who gets it and until when, then the boxes to tick. */
function ToApprove({
  r,
  act,
  needs,
  lastDay,
  reload,
}: Props & { r: R; needs: string | null; lastDay: string }) {
  const { t, locale } = useLocale();
  const type = useType();
  const { busy, error, send } = useSend(reload);
  const [agreed, setAgreed] = useState(false);
  const [withNeeds, setWithNeeds] = useState(false);
  const name = usePartnerName(r);
  async function approve() {
    const ok = await send(() =>
      api.approveTourismPartnerRequest(r.id, {
        needs: withNeeds ? needs : null,
        textVersion: TOURISM_PARTNER_TEXT_VERSION,
        textLanguage: locale,
        confirmed: agreed,
      }),
    );
    if (!ok) setAgreed(false);
  }
  return (
    <Box hue="amber">
      <PartnerHead type={r.service} name={r.partner.name} city={r.city}>
        <PartnerPill r={r} />
      </PartnerHead>
      {r.partner.about ? (
        <Text style={[type.body, { color: colors.muted }]}>
          {r.partner.about}
        </Text>
      ) : null}
      {act ? <Text style={type.strong}>{t("tourism.req.toRead")}</Text> : null}
      <Box>
        <Text style={type.small}>{t("tourism.req.willSee")}</Text>
        <PartnerText
          text={withNeeds ? { ...r, accessibilityNeeds: needs } : r}
        />
      </Box>
      {act && !r.partner.active ? (
        <Text style={[type.body, { color: colors.muted }]}>
          {t("tourism.req.unavailable")}
        </Text>
      ) : null}
      {act && r.partner.active ? (
        <Box filled>
          <Line icon="checkmark-circle-outline" hue="teal">
            {t("tourism.partner.textTo", { name })}
          </Line>
          <Line icon="shield-checkmark-outline" hue="sky">
            {t("tourism.partner.textOnly")}
          </Line>
          <Line icon="person-remove-outline" hue="lavender">
            {t("tourism.partner.textNot")}
          </Line>
          <Line icon="time-outline" hue="amber">
            {t("tourism.partner.textUntil", { date: day(lastDay) })}
          </Line>
          <Line icon="information-circle-outline" hue="peach">
            {t("tourism.partner.textStop")}
          </Line>
          {needs ? (
            <Tick
              checked={withNeeds}
              onChange={(v) => {
                setWithNeeds(v);
                // The text above has changed, so it is agreed to again.
                setAgreed(false);
              }}
            >
              {t("tourism.partner.addNeeds", { needs })}
            </Tick>
          ) : null}
          <Tick checked={agreed} onChange={setAgreed}>
            {t("tourism.partner.agree", { name })}
          </Tick>
        </Box>
      ) : null}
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
            onPress={() =>
              void send(() => api.refuseTourismPartnerRequest(r.id))
            }
          />
        </Buttons>
      ) : null}
    </Box>
  );
}

/** What was sent, to read again, and the way to take it back. */
function SentText({ r, act, reload }: Props & { r: R }) {
  const t = useT();
  const { busy, error, send } = useSend(reload);
  const name = usePartnerName(r);
  async function takeBack() {
    if (
      await ask(t, {
        title: t("tourism.req.takeBackTitle", { name }),
        body: t("tourism.partner.textStop"),
        yes: t("tourism.takeBack"),
        danger: true,
      })
    ) {
      await send(() => api.takeBackTourismPartnerRequest(r.id));
    }
  }
  return (
    <View style={{ gap: 4 }}>
      <Fold label={t("tourism.req.willSee")}>
        <PartnerText text={r} />
      </Fold>
      <Problem>{error}</Problem>
      {act && r.progress !== "DONE" ? (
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

function ToAnswer({ r, ...props }: Props & { r: R }) {
  const { busy, error, send } = useSend(props.reload);
  const name = usePartnerName(r);
  const open = r.questions.find((q) => q.answer === null);
  return (
    <Box hue="peach">
      <PartnerHead type={r.service} name={r.partner.name} city={r.city}>
        <PartnerPill r={r} />
      </PartnerHead>
      <Questions questions={r.questions.filter((q) => q !== open)} />
      {open ? (
        <AnswerForm
          key={open.id}
          name={name}
          question={open.question}
          act={props.act}
          busy={busy}
          onSend={(answer) =>
            void send(() =>
              api.answerTourismPartnerRequest(r.id, open.id, answer),
            )
          }
        />
      ) : null}
      <Problem>{error}</Problem>
      <SentText r={r} {...props} />
    </Box>
  );
}

function QuoteCard({ r, ...props }: Props & { r: R }) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(props.reload);
  const quote = r.quote!;
  const decide = (answer: "choose" | "decline") =>
    send(() => api.decideTourismPartnerRequest(r.id, answer, quote.id));
  async function refuse() {
    if (
      await ask(t, {
        title: t("tourism.partner.refuseTitle"),
        body: t("tourism.req.refuseBody"),
        yes: t("tourism.req.refuse"),
      })
    )
      await decide("decline");
  }
  return (
    <Box>
      <PartnerHead type={r.service} name={r.partner.name} city={r.city} />
      <QuotePrice quote={quote} />
      <QuoteFacts quote={quote} />
      <Questions questions={r.questions} />
      <Problem>{error}</Problem>
      {r.partner.active ? null : (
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
            disabled={busy || quote.expired || !r.visible || !r.partner.active}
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
  phone,
  ...props
}: Props & { r: R; phone: string | null }) {
  const t = useT();
  const type = useType();
  const over = r.progress === "DONE" || r.progress === "CANNOT";
  return (
    <Box hue="mint">
      <PartnerHead type={r.service} name={r.partner.name} city={r.city}>
        <PartnerPill r={r} />
      </PartnerHead>
      {r.quote ? <QuotePrice quote={r.quote} /> : null}
      <ProgressFacts r={r} />
      {over ? null : (
        <Line icon="information-circle-outline" hue="sky">
          {[
            r.progress ? null : t("tourism.partner.chosenHint"),
            t("tourism.partner.compareHint"),
          ]
            .filter(Boolean)
            .join(" ")}
        </Line>
      )}
      {r.partner.active ? null : (
        <Text style={[type.body, { color: colors.muted }]}>
          {t("tourism.req.unavailable")}
        </Text>
      )}
      {props.act && !over && r.partner.active && r.visible ? (
        <PhoneBox r={r} phone={phone} reload={props.reload} />
      ) : null}
      {r.quote ? (
        <Fold label={t("tourism.details")}>
          <QuoteFacts quote={r.quote} />
        </Fold>
      ) : null}
      <SentText r={r} {...props} />
    </Box>
  );
}

/** A phone number goes to one chosen partner, only after its own tick. */
function PhoneBox({
  r,
  phone,
  reload,
}: {
  r: R;
  phone: string | null;
  reload: () => Promise<unknown>;
}) {
  const { t, locale } = useLocale();
  const type = useType();
  const { busy, error, send } = useSend(reload);
  const [open, setOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const name = usePartnerName(r);
  if (r.sharedPhone) {
    return (
      <Box>
        <Line icon="call-outline" hue="mint">
          {t("tourism.partner.phoneTo", { name, phone: r.sharedPhone })}
        </Line>
        <Problem>{error}</Problem>
        <Buttons>
          <IconButton
            icon="close-circle-outline"
            label={t("tourism.partner.phoneOff")}
            busy={busy}
            onPress={() => void send(() => api.stopTourismPhone(r.id))}
          />
        </Buttons>
      </Box>
    );
  }
  if (!phone) {
    return (
      <Line icon="call-outline" muted>
        {t("tourism.partner.phoneMissing")}
      </Line>
    );
  }
  if (!open) {
    return (
      <Buttons>
        <IconButton
          icon="call-outline"
          label={t("tourism.partner.phoneShare")}
          onPress={() => setOpen(true)}
        />
      </Buttons>
    );
  }
  async function share(number: string) {
    const ok = await send(() =>
      api.shareTourismPhone(r.id, {
        phone: number,
        textVersion: TOURISM_PHONE_TEXT_VERSION,
        textLanguage: locale,
        confirmed: agreed,
      }),
    );
    setAgreed(false);
    if (ok) setOpen(false);
  }
  return (
    <Box>
      <Text style={type.strong}>{t("tourism.partner.phoneShare")}</Text>
      <Line icon="call-outline" hue="teal">
        {t("tourism.partner.phoneTo", { name, phone })}
      </Line>
      <Line icon="time-outline" hue="amber">
        {t("tourism.partner.phoneEnds")}
      </Line>
      <Line icon="information-circle-outline" hue="peach">
        {t("tourism.partner.phoneStop")}
      </Line>
      <Tick checked={agreed} onChange={setAgreed}>
        {t("tourism.partner.phoneAgree", { name })}
      </Tick>
      <Problem>{error}</Problem>
      <Buttons>
        <IconButton
          kind="main"
          icon="call-outline"
          label={t("tourism.partner.phoneDo")}
          disabled={busy || !agreed}
          onPress={() => void share(phone)}
        />
        <IconButton
          kind="plain"
          icon="close-outline"
          label={t("common.cancel")}
          onPress={() => setOpen(false)}
        />
      </Buttons>
    </Box>
  );
}
