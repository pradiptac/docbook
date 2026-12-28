import { useCallback, useState } from "react";
import { Linking, Text, View } from "react-native";
import { Redirect } from "expo-router";
import type {
  TourismDeskPast,
  TourismDeskRequest,
  TourismPartnerProgress,
  TourismQuoteInput,
} from "@docbook/api-client";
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
  useSend,
  useType,
} from "@/components/tourism";
import {
  ANSWER_DAYS,
  DateRow,
  FormButtons,
  MAX_QUESTIONS,
  TextForm,
  TextInputRow,
} from "@/components/tourism-desk";
import { Empty, TourismScreen, useTourism } from "@/components/tourism-state";
import { Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate, istIsoDate } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { paiseFrom, rupeeText } from "@/lib/tourism";
import { webScreenHref } from "@/lib/web-session";

const BUSINESS = "/partner/tourism/business";

/** Travel partner: what patients agreed to show, and the partner's own quote and progress. */
export default function PartnerRequestsScreen() {
  const t = useT();
  const data = useTourism(async () => {
    const { partner } = await api.getMyTourismPartner();
    // Applicants and suspended partners read where they stand on the business page.
    return partner?.status === "APPROVED"
      ? api.listTourismDeskRequests()
      : null;
  }, []);
  const { reload } = data;
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  if (data.data === null && !data.loading && !data.error)
    return (
      <Redirect
        href={webScreenHref(BUSINESS, t("tourism.partner.navBusiness"))}
      />
    );
  return (
    <TourismScreen
      title={t("tourism.partner.nav")}
      intro={t("tourism.partner.intro")}
      data={data}
    >
      {(d) =>
        d ? (
          <>
            <Box filled hue="sky">
              <Line icon="information-circle-outline" hue="sky">
                {t("tourism.partner.neutral")}
              </Line>
            </Box>
            {d.requests.map((r) => (
              <Request key={r.id} r={r} reload={refresh} />
            ))}
            {d.requests.length ? null : <Empty>{t("tourism.req.none")}</Empty>}
            {d.past.length ? <Past past={d.past} /> : null}
            <Buttons>
              <IconButton
                icon="globe-outline"
                label={t("tourism.partner.navBusiness")}
                onPress={() =>
                  openWebPage(BUSINESS, t("tourism.partner.navBusiness"))
                }
              />
            </Buttons>
          </>
        ) : null
      }
    </TourismScreen>
  );
}

/** What the partner wrote on requests that are over. */
function Past({ past }: { past: TourismDeskPast[] }) {
  const t = useT();
  const type = useType();
  return (
    <Panel>
      <Fold label={`${t("tourism.req.past")} (${past.length})`}>
        <Text style={type.small}>{t("tourism.partner.pastHint")}</Text>
        {past.map((p) => (
          <Box key={p.reference}>
            <PartnerHead type={p.service} name={p.reference} />
            <QuotePrice quote={p.quote} />
            <QuoteFacts quote={p.quote} />
            <ProgressFacts r={p} />
          </Box>
        ))}
      </Fold>
    </Panel>
  );
}

const ERRORS = {
  LIMIT_REACHED: "tourism.req.eQuestions",
  NOT_FOUND: "tourism.req.eGone",
} as const;

function Request({
  r,
  reload,
}: {
  r: TourismDeskRequest;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(reload, ERRORS);
  const [open, setOpen] = useState<
    "quote" | "question" | "confirm" | "cannot" | null
  >(null);
  const [sent, setSent] = useState(false);
  const chosen = r.status === "CHOSEN";
  const over = r.progress === "DONE" || r.progress === "CANNOT";

  async function run(call: () => Promise<unknown>, says = false) {
    setSent(false);
    if (await send(call)) {
      setOpen(null);
      setSent(says);
    }
  }
  const progress = (
    to: TourismPartnerProgress,
    more?: { bookingReference?: string; reason?: string },
  ) =>
    run(
      () => api.setTourismProgress(r.id, { from: r.progress, to, ...more }),
      true,
    );
  async function withdraw(quoteId: string) {
    if (
      await ask(t, {
        title: t("tourism.partner.withdrawTitle"),
        body: t("tourism.req.withdrawBody"),
        yes: t("tourism.takeBack"),
        danger: true,
      })
    )
      await run(() => api.withdrawTourismQuote(r.id, quoteId));
  }
  async function decline() {
    if (
      await ask(t, {
        title: t("tourism.req.declineTitle"),
        body: t("tourism.req.declineBody"),
        yes: t("tourism.req.decline"),
        danger: true,
      })
    )
      await run(() => api.declineTourismDeskRequest(r.id));
  }

  return (
    <Panel style={{ gap: 12 }}>
      <PartnerHead type={r.service} name={null}>
        {r.status === "SENT" ? null : <PartnerPill r={r} asPartner />}
      </PartnerHead>
      <PartnerText text={r} skipService />
      <Text style={type.small}>
        {t("tourism.received", { date: formatIstDate(r.receivedAt) })} ·{" "}
        {t("tourism.req.seeUntil", { date: formatIstDate(r.visibleUntil) })}
      </Text>
      <Questions questions={r.questions} />
      {chosen && !over ? (
        <Box filled hue="mint">
          {r.progress ? null : (
            <Line icon="checkmark-circle-outline" hue="mint">
              {t("tourism.partner.choseYou")}
            </Line>
          )}
          {r.phone ? (
            <>
              <Line icon="call-outline" hue="mint">
                {t("tourism.partner.phone")}
              </Line>
              <Buttons>
                <IconButton
                  icon="call-outline"
                  label={r.phone}
                  onPress={() => void Linking.openURL(`tel:${r.phone}`)}
                />
              </Buttons>
            </>
          ) : (
            <Line icon="call-outline" hue="mint">
              {t("tourism.partner.noPhone")}
            </Line>
          )}
        </Box>
      ) : null}
      {chosen ? <ProgressFacts r={r} /> : null}
      {r.quote && open !== "quote" ? (
        <Box>
          <Text style={type.strong}>{t("tourism.partner.yourQuote")}</Text>
          <QuotePrice quote={r.quote} />
          <QuoteFacts quote={r.quote} />
        </Box>
      ) : null}
      {open === "quote" ? (
        <QuoteForm
          r={r}
          busy={busy}
          onSend={(input) =>
            void run(() => api.sendTourismQuote(r.id, input), true)
          }
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "question" ? (
        <TextForm
          key="question"
          label={t("tourism.req.question")}
          hint={t("tourism.req.askHint")}
          button={t("tourism.req.sendQuestion")}
          max={500}
          busy={busy}
          onSend={(q) =>
            void run(() => api.askTourismPartnerQuestion(r.id, q), true)
          }
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "confirm" ? (
        <TextForm
          key="confirm"
          box={false}
          label={t("tourism.partner.bookingRef")}
          button={t("tourism.partner.doConfirm")}
          max={60}
          busy={busy}
          onSend={(bookingReference) =>
            void progress("CONFIRMED", { bookingReference })
          }
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "cannot" ? (
        <TextForm
          key="cannot"
          label={t("tourism.partner.cannotWhy")}
          button={t("tourism.partner.doCannot")}
          max={500}
          busy={busy}
          onSend={(reason) => void progress("CANNOT", { reason })}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {sent ? (
        <Line icon="checkmark-circle-outline" hue="mint">
          {t("tourism.req.sent")}
        </Line>
      ) : null}
      <Problem>{error}</Problem>
      {open || over ? null : chosen ? (
        <Buttons>
          {r.progress === null ? (
            <IconButton
              kind="main"
              icon="checkmark-circle-outline"
              label={t("tourism.partner.doConfirm")}
              disabled={busy}
              onPress={() => setOpen("confirm")}
            />
          ) : null}
          {r.progress === "CONFIRMED" ? (
            <IconButton
              kind="main"
              icon="play-circle-outline"
              label={t("tourism.partner.doStart")}
              disabled={busy}
              onPress={() => void progress("IN_PROGRESS")}
            />
          ) : null}
          {r.progress === "IN_PROGRESS" ? (
            <IconButton
              kind="main"
              icon="checkmark-done-outline"
              label={t("tourism.partner.doDone")}
              disabled={busy}
              onPress={() => void progress("DONE")}
            />
          ) : null}
          <IconButton
            kind="plain"
            icon="ban-outline"
            label={t("tourism.partner.doCannot")}
            disabled={busy}
            onPress={() => setOpen("cannot")}
          />
        </Buttons>
      ) : (
        <Buttons>
          <IconButton
            kind={r.quote ? "soft" : "main"}
            icon={r.quote ? "create-outline" : "cash-outline"}
            label={t(
              r.quote ? "tourism.consent.change" : "tourism.partner.giveQuote",
            )}
            disabled={busy}
            onPress={() => setOpen("quote")}
          />
          {r.quote ? (
            <IconButton
              icon="arrow-undo-outline"
              label={t("tourism.takeBack")}
              disabled={busy}
              onPress={() => void withdraw(r.quote!.id)}
            />
          ) : null}
          {r.status === "SENT" && r.questions.length < MAX_QUESTIONS ? (
            <IconButton
              icon="help-circle-outline"
              label={t("tourism.req.ask")}
              disabled={busy}
              onPress={() => setOpen("question")}
            />
          ) : null}
          <IconButton
            kind="plain"
            icon="ban-outline"
            label={t("tourism.req.decline")}
            disabled={busy}
            onPress={() => void decline()}
          />
        </Buttons>
      )}
    </Panel>
  );
}

function QuoteForm({
  r,
  busy,
  onSend,
  onClose,
}: {
  r: TourismDeskRequest;
  busy: boolean;
  onSend: (input: TourismQuoteInput) => void;
  onClose: () => void;
}) {
  const t = useT();
  const q = r.quote;
  const [today] = useState(() => istIsoDate());
  const [last] = useState(() => istIsoDate(ANSWER_DAYS));
  const [v, setV] = useState({
    total: rupeeText(q?.totalPaise),
    dateFrom: q?.dateFrom ?? r.dateFrom ?? "",
    dateTo: q?.dateTo ?? r.dateTo ?? "",
    validUntil: q && !q.expired ? q.validUntil : "",
    included: q?.included ?? "",
    notIncluded: q?.notIncluded ?? "",
    cancellation: q?.cancellation ?? "",
  });
  const set = (key: keyof typeof v) => (value: string) =>
    setV((now) => ({ ...now, [key]: value }));
  const total = paiseFrom(v.total);
  const ready = Boolean(
    total &&
    v.dateFrom &&
    v.dateTo >= v.dateFrom &&
    v.validUntil &&
    v.included.trim() &&
    v.cancellation.trim(),
  );
  return (
    <View style={{ gap: 12 }}>
      <TextInputRow
        label={t("tourism.partner.total")}
        number="money"
        value={v.total}
        onChange={set("total")}
      />
      <DateRow
        label={t("tourism.partner.from")}
        min={today}
        value={v.dateFrom}
        onChange={set("dateFrom")}
      />
      <DateRow
        label={t("tourism.partner.to")}
        min={v.dateFrom || today}
        value={v.dateTo}
        onChange={set("dateTo")}
      />
      <DateRow
        label={t("tourism.req.validUntil")}
        min={today}
        max={last}
        value={v.validUntil}
        onChange={set("validUntil")}
      />
      <TextInputRow
        label={t("tourism.req.included")}
        box
        max={1000}
        value={v.included}
        onChange={set("included")}
      />
      <TextInputRow
        label={t("tourism.req.notIncluded")}
        optional
        box
        max={1000}
        value={v.notIncluded}
        onChange={set("notIncluded")}
      />
      <TextInputRow
        label={t("tourism.partner.cancellation")}
        box
        max={1000}
        value={v.cancellation}
        onChange={set("cancellation")}
      />
      <FormButtons
        label={t("tourism.partner.sendQuote")}
        disabled={busy || !ready}
        onSend={() =>
          onSend({
            totalPaise: total ?? 0,
            dateFrom: v.dateFrom,
            dateTo: v.dateTo,
            validUntil: v.validUntil,
            included: v.included,
            notIncluded: v.notIncluded,
            cancellation: v.cancellation,
            replaces: q?.id ?? null,
          })
        }
        onClose={onClose}
      />
    </View>
  );
}
