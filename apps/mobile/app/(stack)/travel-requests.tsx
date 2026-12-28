import { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type {
  TourismOptionInput,
  TourismProviderRequest,
} from "@docbook/api-client";
import {
  ask,
  Box,
  Buttons,
  IconButton,
  Line,
  OptionFacts,
  OptionPrice,
  Problem,
  ProviderHead,
  Questions,
  RequestPill,
  RequestText,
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
import { paiseFrom, rupeeText } from "@/lib/tourism";

/** Doctor, clinic or lab: requests that patients sent, to answer with an estimate or not at all. */
export default function TravelRequestsScreen() {
  const params = useLocalSearchParams<{ area?: string }>();
  const area = params.area === "clinic" ? "clinic" : "doctor";
  const t = useT();
  const data = useTourism(() => api.listTourismProviderRequests(area), [area]);
  const { reload } = data;
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  return (
    <TourismScreen
      title={t("tourism.req.nav")}
      intro={t("tourism.req.intro")}
      data={data}
    >
      {({ requests }) => (
        <>
          <Box filled hue="sky">
            <Line icon="information-circle-outline" hue="sky">
              {t("tourism.req.neutral")}
            </Line>
          </Box>
          {requests.map((r) => (
            <Request key={r.id} r={r} reload={refresh} />
          ))}
          {requests.length ? null : <Empty>{t("tourism.req.none")}</Empty>}
        </>
      )}
    </TourismScreen>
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
  r: TourismProviderRequest;
  reload: () => Promise<unknown>;
}) {
  const t = useT();
  const type = useType();
  const { busy, error, send } = useSend(reload, ERRORS);
  const [open, setOpen] = useState<"option" | "question" | null>(null);
  const [sent, setSent] = useState(false);
  const chosen = r.status === "CHOSEN";

  async function run(call: () => Promise<unknown>, says = false) {
    setSent(false);
    if (await send(call)) {
      setOpen(null);
      setSent(says);
    }
  }
  async function withdraw(optionId: string) {
    if (
      await ask(t, {
        title: t("tourism.req.withdrawTitle"),
        body: t("tourism.req.withdrawBody"),
        yes: t("tourism.takeBack"),
        danger: true,
      })
    )
      await run(() => api.withdrawTourismOption(r.id, optionId));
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
      await run(() => api.declineTourismProviderRequest(r.id));
  }

  return (
    <Panel style={{ gap: 12 }}>
      <ProviderHead
        kind={r.kind}
        name={r.treatment ?? t("tourism.req.untitled")}
        city={r.askedName}
      >
        {r.status === "SENT" ? null : (
          <RequestPill
            status={r.status}
            label={
              r.status === "QUESTION"
                ? t("tourism.req.status.asked")
                : r.status === "OPTION"
                  ? t("tourism.req.status.answered")
                  : undefined
            }
          />
        )}
      </ProviderHead>
      <RequestText text={{ ...r, treatment: null }} />
      <Text style={type.small}>
        {t("tourism.received", { date: formatIstDate(r.receivedAt) })} ·{" "}
        {t("tourism.req.seeUntil", { date: formatIstDate(r.visibleUntil) })}
      </Text>
      <Questions questions={r.questions} />
      {r.sharedRecords.length ? (
        <Buttons>
          <IconButton
            icon="document-lock-outline"
            label={t("tourism.req.seeRecords")}
            onPress={() => router.push("/shared-records")}
          />
        </Buttons>
      ) : null}
      {chosen ? (
        <Box filled hue="mint">
          <Line icon="checkmark-circle-outline" hue="mint">
            {t("tourism.req.choseYou")}
          </Line>
        </Box>
      ) : null}
      {r.option && open !== "option" ? (
        <Box>
          <Text style={type.strong}>{t("tourism.req.yourEstimate")}</Text>
          <OptionPrice option={r.option} />
          <OptionFacts option={r.option} />
        </Box>
      ) : null}
      {open === "option" ? (
        <OptionForm
          r={r}
          busy={busy}
          onSend={(input) =>
            void run(() => api.sendTourismOption(r.id, input), true)
          }
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "question" ? (
        <TextForm
          label={t("tourism.req.question")}
          hint={t("tourism.req.askHint")}
          button={t("tourism.req.sendQuestion")}
          max={500}
          busy={busy}
          onSend={(q) =>
            void run(() => api.askTourismProviderQuestion(r.id, q), true)
          }
          onClose={() => setOpen(null)}
        />
      ) : null}
      {sent ? (
        <Line icon="checkmark-circle-outline" hue="mint">
          {t("tourism.req.sent")}
        </Line>
      ) : null}
      <Problem>{error}</Problem>
      {chosen || open ? null : (
        <Buttons>
          <IconButton
            kind={r.option ? "soft" : "main"}
            icon={r.option ? "create-outline" : "cash-outline"}
            label={t(
              r.option ? "tourism.consent.change" : "tourism.req.giveEstimate",
            )}
            disabled={busy}
            onPress={() => setOpen("option")}
          />
          {r.option ? (
            <IconButton
              icon="arrow-undo-outline"
              label={t("tourism.takeBack")}
              disabled={busy}
              onPress={() => void withdraw(r.option!.id)}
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

function OptionForm({
  r,
  busy,
  onSend,
  onClose,
}: {
  r: TourismProviderRequest;
  busy: boolean;
  onSend: (input: TourismOptionInput) => void;
  onClose: () => void;
}) {
  const t = useT();
  const o = r.option;
  const [today] = useState(() => istIsoDate());
  const [last] = useState(() => istIsoDate(ANSWER_DAYS));
  const [v, setV] = useState({
    service: o?.service ?? r.treatment ?? "",
    min: rupeeText(o?.minPaise),
    max: rupeeText(o?.maxPaise),
    included: o?.included ?? "",
    notIncluded: o?.notIncluded ?? "",
    earliestDate: o && o.earliestDate >= today ? o.earliestDate : "",
    stayDays: o?.stayDays == null ? "" : String(o.stayDays),
    validUntil: o && !o.expired ? o.validUntil : "",
    note: o?.note ?? "",
  });
  const set = (key: keyof typeof v) => (value: string) =>
    setV((now) => ({ ...now, [key]: value }));
  const min = paiseFrom(v.min);
  const max = paiseFrom(v.max);
  const stay = v.stayDays === "" ? null : Number(v.stayDays);
  const ready = Boolean(
    v.service.trim() &&
    min &&
    max &&
    max >= min &&
    v.earliestDate &&
    v.validUntil &&
    (stay === null || (Number.isInteger(stay) && stay <= 365)),
  );
  return (
    <Box>
      <TextInputRow
        label={t("tourism.req.service")}
        max={160}
        value={v.service}
        onChange={set("service")}
      />
      <TextInputRow
        label={t("tourism.req.minPrice")}
        number="money"
        value={v.min}
        onChange={set("min")}
      />
      <TextInputRow
        label={t("tourism.req.maxPrice")}
        number="money"
        value={v.max}
        onChange={set("max")}
      />
      <DateRow
        label={t("tourism.req.earliest")}
        min={today}
        value={v.earliestDate}
        onChange={set("earliestDate")}
      />
      <DateRow
        label={t("tourism.req.validUntil")}
        min={today}
        max={last}
        value={v.validUntil}
        onChange={set("validUntil")}
      />
      <TextInputRow
        label={t("tourism.req.stay")}
        optional
        number="whole"
        max={3}
        value={v.stayDays}
        onChange={set("stayDays")}
      />
      <TextInputRow
        label={t("tourism.req.included")}
        optional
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
        label={t("tourism.req.note")}
        optional
        box
        max={1000}
        value={v.note}
        onChange={set("note")}
      />
      <FormButtons
        label={t("tourism.req.sendEstimate")}
        disabled={busy || !ready}
        onSend={() =>
          onSend({
            service: v.service,
            minPaise: min ?? 0,
            maxPaise: max ?? 0,
            included: v.included,
            notIncluded: v.notIncluded,
            earliestDate: v.earliestDate,
            stayDays: stay,
            validUntil: v.validUntil,
            note: v.note,
            replaces: o?.id ?? null,
          })
        }
        onClose={onClose}
      />
    </Box>
  );
}
