import { useEffect, useState } from "react";
import { Alert, RefreshControl, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  CANCEL_REASON_LABELS,
  type AppointmentDto,
  type CancelReasonCode,
  type VisitChangeInfo,
  type VisitSummary,
} from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Field,
  Label,
  ListRow,
  Muted,
  Notice,
  Panel,
  Pill,
  RowGroup,
  ScrollScreen,
  SectionTitle,
  StateView,
  statusTone,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, formatIst, formatIstShort, istIsoDate, istYmdOf, rupees, statusLabel, visitIsOver } from "@/lib/format";
import {
  appointmentNeedsPayment,
  isAwaitingPayment,
  payScreenHref,
  paymentLabel,
  startAppointmentPayment,
} from "@/lib/payments";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { canJoinVideo, joinVideoVisit } from "@/lib/video";
import { AtHomeHint, FeelingPanel, PlainPanel, QuestionsPanel, ThanksPanel } from "@/components/visit-extras";
import { HandoutRows } from "@/components/handouts";
import { VisitVoiceMessage } from "@/components/voice-message";
import { ReadAloud } from "@/components/read-aloud";
import { patientRxInstruction } from "@docbook/validation";
import { useLocale } from "@/lib/i18n/locale";
import type { HandoutItem } from "@docbook/api-client";

/** Plan F3: leaflets the doctor gave at this visit (hidden when there are none). */
function VisitLeaflets({ appointmentId }: { appointmentId: string }) {
  const [items, setItems] = useState<HandoutItem[] | null>(null);
  useEffect(() => {
    let live = true;
    api
      .myHandouts(appointmentId)
      .then((r) => live && setItems(r.handouts))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [appointmentId]);
  if (!items?.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <SectionTitle>Leaflets from your doctor</SectionTitle>
      <HandoutRows items={items} compact />
    </View>
  );
}

const CHANGEABLE = new Set(["HELD", "PENDING_CONFIRMATION", "CONFIRMED"]);
const CHECK_IN_OPEN = new Set(["HELD", "CONFIRMED", "CHECKED_IN"]);

const BLOCK_TEXT: Record<string, string> = {
  state: "This visit can no longer be changed.",
  policy: "Online changes are not allowed for this visit. Please call the clinic.",
  cutoff: "Online changes have closed for this visit. Please call the clinic.",
  limit: "This visit has already been moved the most times allowed. Please call the clinic.",
};

type Data = {
  appt: AppointmentDto;
  summary: VisitSummary | null;
  change: VisitChangeInfo | null;
  queue: { ahead: number; etaMin: number; runningLateMin: number | null } | null;
};

export default function VisitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const handle = useErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reasonCode, setReasonCode] = useState<CancelReasonCode>("patient_asked");
  const [reasonNote, setReasonNote] = useState("");

  const load = useLoad<Data>(
    async () => {
      const appt = await api.getAppointment(id);
      const sameDay = istYmdOf(appt.startsAt) === istIsoDate();
      const [summary, change, queue] = await Promise.all([
        api.visitSummary(id).catch(() => null),
        CHANGEABLE.has(appt.status) ? api.visitChangeInfo(id).catch(() => null) : Promise.resolve(null),
        sameDay && (appt.status === "CONFIRMED" || appt.status === "CHECKED_IN")
          ? api.visitQueuePosition(id).then((r) => r.queue).catch(() => null)
          : Promise.resolve(null),
      ]);
      return { appt, summary, change, queue };
    },
    [id],
    { fallback: "Could not load this visit." },
  );

  async function run(key: string, fn: () => Promise<void>, fallback: string) {
    setBusy(key);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  const d = load.data;
  const appt = d?.appt;
  const summary = d?.summary;
  const opts = d?.change?.options;
  const policy = d?.change?.policy;
  const doctorName = summary?.doctor.name ?? appt?.doctor?.displayName ?? "Your doctor";

  function confirmCancel() {
    if (!opts) return;
    const refund =
      opts.paidPaise > 0
        ? opts.refundPercent >= 100
          ? `You'll get a full refund of ${rupees(opts.refundPaise)}.`
          : `You'll get ${opts.refundPercent}% back (${rupees(opts.refundPaise)}).`
        : "Nothing has been paid, so there's no refund to make.";
    Alert.alert("Cancel this visit?", `${refund} The slot will open for others.`, [
      { text: "Keep visit", style: "cancel" },
      {
        text: "Cancel visit",
        style: "destructive",
        onPress: () =>
          void run(
            "cancel",
            async () => {
              const r = await api.cancelVisit(id, {
                reasonCode,
                ...(reasonNote.trim() ? { reason: reasonNote.trim() } : {}),
              });
              setCancelOpen(false);
              await load.reload();
              setMessage(
                r.refund.refundedPaise > 0
                  ? `Visit cancelled. Refund of ${rupees(r.refund.refundedPaise)} started; it usually reaches you in 5–7 working days.`
                  : r.refund.failed || r.refund.pending
                    ? "Visit cancelled. Your refund is being processed."
                    : "Visit cancelled.",
              );
            },
            "Could not cancel. Try again.",
          ),
      },
    ]);
  }

  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={load.refreshing} onRefresh={() => void load.reload()} />}>
      <Stack.Screen options={{ title: "Visit", headerTitle: appt ? formatCalendarDate(istYmdOf(appt.startsAt)) : "Visit" }} />
      <StateView loading={load.loading} error={load.error} onRetry={() => void load.reload()}>
        {appt ? (
          <>
            <Panel>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ flex: 1, fontSize: 19, fontWeight: "700", color: colors.ink }}>{doctorName}</Text>
                <Pill label={statusLabel(appt.status, visitIsOver(appt))} tone={isAwaitingPayment(appt) ? "amber" : statusTone(appt.status)} />
              </View>
              {summary?.doctor.speciality ? <Muted>{summary.doctor.speciality}</Muted> : null}
              <Text style={{ color: colors.ink, fontSize: 16 }}>{formatIst(appt.startsAt)}</Text>
              <Muted>
                {[
                  appt.modality === "TELEMEDICINE" ? "Video visit" : appt.modality === "HOME_VISIT" ? "Home visit" : summary?.place ? `${summary.place.name}, ${summary.place.city}` : "In person",
                  appt.familyMember?.fullName ? `for ${appt.familyMember.fullName}` : null,
                  appt.tokenNumber != null ? `Token ${appt.tokenNumber}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Muted>
              {appt.feePaise ? (
                <Muted>
                  Fee {rupees(appt.feePaise)} · {paymentLabel(appt.paymentStatus)}
                </Muted>
              ) : null}
              {appt.cancellationReason ? <Muted>Reason: {appt.cancellationReason}</Muted> : null}
            </Panel>

            {message ? <Notice>{message}</Notice> : null}
            <ErrorText>{error}</ErrorText>

            {d?.queue ? (
              <Notice icon="people-outline">
                {d.queue.ahead === 0
                  ? "You're next in line."
                  : `${d.queue.ahead} ${d.queue.ahead === 1 ? "person" : "people"} ahead of you, about ${d.queue.etaMin} min.`}
                {d.queue.runningLateMin ? ` The doctor is running about ${d.queue.runningLateMin} min late.` : ""}
              </Notice>
            ) : null}

            {isAwaitingPayment(appt) ? (
              <Notice tone="amber" icon="time-outline">
                Your slot is held. Finish payment
                {appt.expiresAt ? ` by ${formatIstShort(appt.expiresAt)}` : " within 15 minutes"} to confirm it.
              </Notice>
            ) : null}

            {/* Upcoming actions */}
            {CHANGEABLE.has(appt.status) || appt.status === "CHECKED_IN" || appt.status === "IN_CONSULTATION" ? (
              <View style={{ gap: 8 }}>
                {appointmentNeedsPayment(appt.paymentStatus, appt.feePaise) && CHANGEABLE.has(appt.status) ? (
                  <Button
                    label="Pay now"
                    loading={busy === "pay"}
                    onPress={() =>
                      void run(
                        "pay",
                        async () => {
                          const r = await startAppointmentPayment(appt.id);
                          if (r.mode === "razorpay") router.push(payScreenHref(r.paymentId));
                          else {
                            setMessage("Payment received. Your visit is confirmed.");
                            await load.reload();
                          }
                        },
                        "Payment couldn't start. Try again.",
                      )
                    }
                  />
                ) : null}
                {canJoinVideo(appt) ? (
                  <Button
                    label="Join video visit"
                    loading={busy === "video"}
                    onPress={() => void run("video", () => joinVideoVisit(appt.id), "Could not join the video visit.")}
                  />
                ) : null}
                {CHECK_IN_OPEN.has(appt.status) && !visitIsOver(appt) ? (
                  <Button label="Pre-visit check-in" variant="ghost" onPress={() => router.push(`/check-in/${appt.id}`)} />
                ) : null}
              </View>
            ) : null}

            {opts && policy ? (
              <View style={{ gap: 8 }}>
                <SectionTitle>Change or cancel</SectionTitle>
                <Panel style={{ gap: 6 }}>
                  {opts.freeChange ? (
                    <Notice>The doctor or clinic moved this visit, so your next change is free with a full refund.</Notice>
                  ) : null}
                  {opts.paidPaise > 0 ? (
                    <Text style={{ color: colors.ink }}>
                      Cancel now: {opts.refundPercent}% refund ({rupees(opts.refundPaise)} of {rupees(opts.paidPaise)})
                    </Text>
                  ) : (
                    <Text style={{ color: colors.ink }}>Nothing paid yet, so cancelling is free.</Text>
                  )}
                  {opts.fullRefundUntil ? <Muted>Full refund until {formatIst(opts.fullRefundUntil)}</Muted> : null}
                  {!opts.freeChange && policy.lateRefundPercent < 100 ? (
                    <Muted>
                      Within {policy.fullRefundHours} h of the visit, {policy.lateRefundPercent}% is refunded.
                    </Muted>
                  ) : null}
                  <Muted>Online changes close {formatIst(opts.changesCloseAt)}</Muted>
                  {appt.status === "CONFIRMED" ? (
                    <Muted>
                      {opts.reschedulesLeft} reschedule{opts.reschedulesLeft === 1 ? "" : "s"} left
                    </Muted>
                  ) : null}
                </Panel>
                <ButtonRow>
                  {opts.canReschedule ? (
                    <Button label="Reschedule" variant="ghost" flex onPress={() => router.push(`/reschedule/${appt.id}`)} />
                  ) : null}
                  {opts.canCancel ? (
                    <Button label={cancelOpen ? "Keep visit" : "Cancel visit"} variant="ghost" flex onPress={() => setCancelOpen((v) => !v)} />
                  ) : null}
                </ButtonRow>
                {!opts.canReschedule && opts.rescheduleBlock && appt.status === "CONFIRMED" ? (
                  <Muted>Reschedule: {BLOCK_TEXT[opts.rescheduleBlock]}</Muted>
                ) : null}
                {!opts.canCancel && opts.cancelBlock ? <Muted>Cancel: {BLOCK_TEXT[opts.cancelBlock]}</Muted> : null}
                {cancelOpen ? (
                  <Panel>
                    <Label>Why are you cancelling?</Label>
                    <ChipRow
                      wrap
                      options={Object.entries(CANCEL_REASON_LABELS).map(([value, label]) => ({
                        value: value as CancelReasonCode,
                        label,
                      }))}
                      value={reasonCode}
                      onChange={setReasonCode}
                    />
                    <Field placeholder="Anything the doctor should know (optional)" value={reasonNote} onChangeText={setReasonNote} maxLength={300} />
                    <Button label="Cancel this visit" variant="danger" loading={busy === "cancel"} onPress={confirmCancel} />
                  </Panel>
                ) : null}
              </View>
            ) : null}

            {/* After the visit */}
            {summary && appt.status === "COMPLETED" ? <AfterVisit summary={summary} reload={load.reload} /> : null}
            <VisitVoiceMessage appointmentId={appt.id} doctorName={doctorName} />
            {appt.status === "COMPLETED" ? <VisitLeaflets appointmentId={appt.id} /> : null}

            <RowGroup title="More">
              {appt.status === "COMPLETED" ? (
                <ListRow icon="chatbubble-ellipses-outline" title="Message the doctor" subtitle="Questions about this visit" onPress={() => router.push(`/messages/${appt.id}`)} />
              ) : null}
              {appt.status === "COMPLETED" ? (
                <ListRow icon="happy-outline" title="Share feedback" onPress={() => router.push(`/feedback/${appt.id}`)} />
              ) : null}
              {appt.status === "COMPLETED" && summary && !summary.reviewed ? (
                <ListRow icon="star-outline" title="Rate this doctor" onPress={() => router.push("/reviews")} />
              ) : null}
              {appt.paymentStatus === "PAID" || appt.paymentStatus?.includes("REFUND") ? (
                <ListRow icon="receipt-outline" title="Invoices" onPress={() => router.push("/invoices")} />
              ) : null}
              {appt.doctor?.slug ? (
                <ListRow icon="calendar-outline" title="Book again" onPress={() => router.push(`/book/${appt.doctor!.slug}`)} />
              ) : null}
            </RowGroup>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function AfterVisit({ summary, reload }: { summary: VisitSummary; reload: () => Promise<void> }) {
  const handle = useErrorHandler();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(fn: () => Promise<unknown>, done: string, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setNote(done);
      await reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  const vitals = summary.note?.vitals ? Object.entries(summary.note.vitals) : [];
  return (
    <View style={{ gap: 8 }}>
      {note ? <Notice>{note}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      {summary.status === "COMPLETED" ? <FeelingPanel summary={summary} reload={reload} /> : null}
      {summary.plain ? <PlainPanel plain={summary.plain} /> : null}
      {summary.note ? (
        <>
          <SectionTitle>Doctor's notes</SectionTitle>
          <Panel style={{ gap: 6 }}>
            {summary.note.chiefComplaint ? <Detail label="Reason for visit" value={summary.note.chiefComplaint} /> : null}
            {summary.note.assessment ? <Detail label="Assessment" value={summary.note.assessment} /> : null}
            {summary.note.plan ? <Detail label="Plan" value={summary.note.plan} /> : null}
            {vitals.length ? <Detail label="Vitals" value={vitals.map(([k, v]) => `${k}: ${v}`).join(" · ")} /> : null}
          </Panel>
        </>
      ) : null}
      {summary.prescription ? (
        <>
          <SectionTitle>Prescription</SectionTitle>
          <Panel style={{ gap: 8 }}>
            {summary.prescription.items.map((i) => (
              <View key={i.id} style={{ gap: 2 }}>
                <Text style={{ color: colors.ink, fontWeight: "600" }}>{i.medicineName}</Text>
                <Muted>{[i.dosage, i.frequency, i.duration].filter(Boolean).join(" · ")}</Muted>
                {i.instructions ? <Muted>{i.instructions}</Muted> : null}
                {summary.atHome?.[i.medicineName] ? <AtHomeHint home={summary.atHome[i.medicineName]!} /> : null}
              </View>
            ))}
            {summary.prescription.notes ? <Muted>{summary.prescription.notes}</Muted> : null}
            {/* Plan H4: medicines read aloud in the app's language, and the picture dose chart. */}
            <RxListen items={summary.prescription.items} />
            <Button
              label="Dose chart"
              variant="ghost"
              onPress={() => router.push(`/dose-chart/${summary.prescription!.id}`)}
            />
            {summary.remindersOn ? (
              <Notice>Medicine reminders are on.</Notice>
            ) : (
              <Button
                label="Remind me to take these"
                variant="ghost"
                loading={busy}
                onPress={() =>
                  void act(
                    () => api.remindersFromPrescription(summary.prescription!.id),
                    "Reminders added. See them under Medicines.",
                    "Could not add reminders.",
                  )
                }
              />
            )}
          </Panel>
        </>
      ) : null}
      {summary.followUp ? (
        <Notice icon="calendar-outline">
          Follow-up due {formatCalendarDate(summary.followUp.dueDate, { year: true })}
          {summary.followUp.note ? `: ${summary.followUp.note}` : ""}
        </Notice>
      ) : null}
      {summary.status === "COMPLETED" ? (
        <>
          <QuestionsPanel appointmentId={summary.id} doctorName={summary.doctor.name} />
          <ThanksPanel appointmentId={summary.id} doctorName={summary.doctor.name} />
        </>
      ) : null}
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "700" }}>{label.toUpperCase()}</Text>
      <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 21 }}>{value}</Text>
    </View>
  );
}

function RxListen({ items }: { items: Array<{ medicineName: string; dosage?: string | null; frequency?: string | null; timing?: string | null; duration?: string | null; instructions?: string | null }> }) {
  const { locale, t } = useLocale();
  return (
    <ReadAloud
      lang={locale}
      label={t("engage.raMeds")}
      text={items.map(
        (i) =>
          `${i.medicineName}. ${patientRxInstruction(i, locale) ?? [i.dosage, i.frequency, i.timing, i.duration].filter(Boolean).join(", ")}${i.instructions ? `. ${i.instructions}` : ""}.`,
      )}
    />
  );
}
