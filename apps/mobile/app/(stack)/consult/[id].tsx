import { useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import type { ConsultMessage, ConsultRoom } from "@docbook/api-client";
import { Button, ButtonRow, ChipRow, ErrorText, Field, Label, LinkButton, Muted, Notice, Panel, Pill, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { openSignedFile } from "@/lib/files";
import { formatIstShort, formatIstTime, rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { payScreenHref } from "@/lib/payments";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { joinVideoVisit } from "@/lib/video";
import { docbookPath, webScreenHref } from "@/lib/web-session";

const STATUS_KEY = {
  PENDING_PAYMENT: "consult.statusPending",
  QUEUED: "consult.statusQueued",
  ACTIVE: "consult.statusActive",
  COMPLETED: "consult.statusCompleted",
  EXPIRED: "consult.statusExpired",
  CANCELLED: "consult.statusCancelled",
} as const;

const FREQUENCIES = ["Once a day", "Twice a day", "Three times a day", "At bedtime", "When needed"];
const DURATIONS = ["3 days", "5 days", "7 days", "10 days", "14 days", "1 month"];

type Med = { medicineName: string; dosage: string; frequency: string; duration: string };

/** Instant consult chat, for the patient or the assigned doctor. Polls every 4 s while open. */
export default function ConsultRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const handle = useErrorHandler();
  const room = useLoad<ConsultRoom>(() => api.getConsult(id), [id], { fallback: "Could not load this consult.", pollMs: 4000 });
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const r = room.data;
  const isDoctor = r?.role === "doctor";

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await room.reload({ silent: true });
    } catch (err) {
      setError(handle(err, t("consult.sendFailed")));
    } finally {
      setBusy(null);
    }
  }

  async function attach() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    const file = res.canceled ? null : res.assets[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" } as unknown as Blob);
    await run("file", () => api.uploadConsultAttachment(id, form));
  }

  async function call(mode: "audio" | "video") {
    await run("call", async () => {
      const s = await api.startConsultCall(id, mode);
      const path = s.joinUrl ? docbookPath(s.joinUrl) : null;
      if (path?.startsWith("/video/")) router.push(webScreenHref(path, "Call"));
      else if (s.joinUrl) await Linking.openURL(s.joinUrl);
    });
  }

  const name = (m: ConsultMessage) =>
    m.fromDoctor === isDoctor ? t("consult.you") : m.fromDoctor ? (r?.doctor?.name ?? "Doctor") : (r?.patientName ?? "Patient");
  const title = r ? (isDoctor ? (r.patientName ?? "Patient") : r.doctor ? r.doctor.name : r.topic) : t("consult.eyebrow");

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 96 : 0}
    >
      <Stack.Screen options={{ title, headerTitle: title }} />
      <ScrollView
        ref={scroller}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
      >
        <StateView loading={room.loading} error={room.error} onRetry={() => void room.reload()}>
          {r ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Pill label={t(r.feePaise === 0 && r.status === "EXPIRED" ? "consult.statusExpiredFree" : STATUS_KEY[r.status])} tone={r.status === "ACTIVE" ? "mint" : r.status === "QUEUED" || r.status === "PENDING_PAYMENT" ? "amber" : "grey"} />
                <Muted>
                  {r.topic} · {r.feePaise > 0 ? rupees(r.feePaise) : "Free"}
                </Muted>
              </View>

              {r.status === "PENDING_PAYMENT" && r.role === "patient" ? (
                <Panel style={{ gap: 8 }}>
                  <Text style={{ color: colors.ink, fontWeight: "600" }}>{t("consult.pendingPayment")}</Text>
                  <ButtonRow>
                    {r.payment ? <Button flex label={t("consult.completePayment")} onPress={() => router.push(payScreenHref(r.payment!.id))} /> : null}
                    {r.canCancel ? <Button flex variant="ghost" label={t("consult.cancel")} loading={busy === "cancel"} onPress={() => void run("cancel", () => api.cancelConsult(id))} /> : null}
                  </ButtonRow>
                </Panel>
              ) : null}

              {r.status === "QUEUED" ? (
                <Panel style={{ gap: 6 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>{t("consult.waitingTitle")}</Text>
                  <Muted>{t("consult.waitingBody", { speciality: r.speciality.name })}</Muted>
                  {r.expiresAt ? <Text style={{ color: colors.primary, fontSize: 13 }}>{t(r.feePaise === 0 ? "consult.closesBy" : "consult.refundBy", { time: formatIstTime(r.expiresAt) })}</Text> : null}
                  {r.canCancel ? <Button variant="ghost" label={t(r.feePaise === 0 ? "consult.cancelFree" : "consult.cancel")} loading={busy === "cancel"} onPress={() => void run("cancel", () => api.cancelConsult(id))} /> : null}
                </Panel>
              ) : null}

              {r.status === "EXPIRED" || r.status === "CANCELLED" ? (
                <Panel style={{ gap: 6 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>
                    {r.status === "EXPIRED" ? t("consult.expiredTitle") : t("consult.cancelledTitle")}
                  </Text>
                  {r.status === "EXPIRED" ? <Muted>{t(r.feePaise === 0 ? "consult.expiredFree" : "consult.expiredBody")}</Muted> : null}
                  {r.payment?.refundedPaise ? <Text style={{ color: colors.primary }}>Refund of {rupees(r.payment.refundedPaise)} started.</Text> : null}
                  {r.role === "patient" ? <Button label={t("consult.tryAgain")} onPress={() => router.replace("/consult")} /> : null}
                </Panel>
              ) : null}

              {r.status === "ACTIVE" && isDoctor ? (
                <ButtonRow>
                  <Button flex compact variant="ghost" label={t("consult.dAudio")} loading={busy === "call"} onPress={() => void call("audio")} />
                  <Button flex compact variant="ghost" label={t("consult.dVideo")} loading={busy === "call"} onPress={() => void call("video")} />
                  <Button flex compact label={t("consult.dEnd")} onPress={() => setEnding((v) => !v)} />
                </ButtonRow>
              ) : null}
              {r.status === "ACTIVE" && r.role === "patient" && r.call?.active && r.appointmentId ? (
                <Button
                  label={t("consult.joinCall")}
                  loading={busy === "call"}
                  onPress={() => void run("call", () => joinVideoVisit(r.appointmentId!))}
                />
              ) : null}

              {ending && r.canEnd ? <EndForm id={id} onDone={() => { setEnding(false); void room.reload({ silent: true }); }} /> : null}

              {r.symptoms ? (
                <Notice tone="teal" icon="document-text-outline">
                  {r.symptoms}
                </Notice>
              ) : null}

              {r.messages.map((m) =>
                m.kind === "system" ? (
                  <Text key={m.id} style={{ alignSelf: "center", color: colors.muted, fontSize: 12, textAlign: "center", paddingHorizontal: 12 }}>
                    {m.body}
                  </Text>
                ) : (
                  <Bubble key={m.id} m={m} mine={m.fromDoctor === isDoctor} name={name(m)} />
                ),
              )}

              {r.status === "COMPLETED" ? (
                <Panel style={{ gap: 8 }}>
                  {r.summary ? (
                    <>
                      <Label>{t("consult.summary")}</Label>
                      <Text style={{ color: colors.ink }}>{r.summary}</Text>
                    </>
                  ) : null}
                  {r.prescription ? (
                    <>
                      <Label>{t("consult.prescription")}</Label>
                      {r.prescription.items.map((i, n) => (
                        <Text key={n} style={{ color: colors.ink }}>
                          • {i.medicineName}, {i.dosage}, {i.frequency}, {i.duration}
                        </Text>
                      ))}
                    </>
                  ) : null}
                  <Muted>
                    {r.followUpOpen && r.followUpUntil ? t("consult.followUpOpen", { date: formatIstShort(r.followUpUntil) }) : t("consult.followUpClosed")}
                  </Muted>
                  {r.role === "patient" && r.followUpOpen && r.doctor ? (
                    <LinkButton label={t("consult.bookFollowUp")} onPress={() => router.push(`/book/${r.doctor!.slug}`)} />
                  ) : null}
                </Panel>
              ) : null}
            </>
          ) : null}
        </StateView>
      </ScrollView>
      {r?.canWrite ? (
        <View style={{ padding: 12, gap: 6, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.panel }}>
          <ErrorText>{error}</ErrorText>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
            <Pressable
              onPress={() => void attach()}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityLabel={t("consult.attach")}
              style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name={busy === "file" ? "hourglass-outline" : "attach"} size={20} color={colors.primary} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Field value={draft} onChangeText={setDraft} placeholder={t("consult.typeMessage")} multiline maxLength={2000} />
            </View>
            <Button
              label={t("consult.send")}
              compact
              loading={busy === "send"}
              disabled={!draft.trim()}
              onPress={() =>
                void run("send", async () => {
                  await api.postConsultMessage(id, draft.trim());
                  setDraft("");
                })
              }
            />
          </View>
        </View>
      ) : error ? (
        <View style={{ padding: 12 }}>
          <ErrorText>{error}</ErrorText>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function Bubble({ m, mine, name }: { m: ConsultMessage; mine: boolean; name: string }) {
  const [opening, setOpening] = useState(false);
  const file = m.file;
  return (
    <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "85%", gap: 2 }}>
      <Pressable
        disabled={!file || opening}
        onPress={async () => {
          if (!file) return;
          setOpening(true);
          await openSignedFile(`${API_BASE_URL}${file.url}`, file.name, file.contentType).catch(() => undefined);
          setOpening(false);
        }}
        style={{
          backgroundColor: mine ? colors.primary : colors.panel,
          borderWidth: mine ? 0 : 1,
          borderColor: colors.border,
          borderRadius: 16,
          paddingHorizontal: 12,
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        }}
      >
        {file ? <Ionicons name={file.contentType.startsWith("image/") ? "image-outline" : "document-outline"} size={18} color={mine ? colors.onPrimary : colors.primary} /> : null}
        <Text style={{ color: mine ? colors.onPrimary : colors.ink, fontSize: 15, lineHeight: 21, textDecorationLine: file ? "underline" : "none" }}>
          {file ? file.name : m.body}
        </Text>
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 11, alignSelf: mine ? "flex-end" : "flex-start" }}>
        {name} · {formatIstTime(m.at)}
      </Text>
    </View>
  );
}

function EndForm({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useT();
  const handle = useErrorHandler();
  const [summary, setSummary] = useState("");
  const [advice, setAdvice] = useState("");
  const [meds, setMeds] = useState<Med[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (i: number, patch: Partial<Med>) => setMeds((xs) => xs.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.endConsult(id, {
        summary: summary.trim(),
        advice: advice.trim() || undefined,
        items: meds.filter((m) => m.medicineName.trim() && m.dosage.trim()),
      });
      onDone();
    } catch (err) {
      setError(handle(err, "Could not end the consult."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 8 }}>
      <Label>{t("consult.dSummary")}</Label>
      <Field value={summary} onChangeText={setSummary} multiline maxLength={2000} />
      <Label>{t("consult.dAdvice")}</Label>
      <Field value={advice} onChangeText={setAdvice} multiline maxLength={2000} />
      {meds.map((m, i) => (
        <View key={i} style={{ gap: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
          <Field value={m.medicineName} onChangeText={(v) => set(i, { medicineName: v })} placeholder="Medicine" />
          <Field value={m.dosage} onChangeText={(v) => set(i, { dosage: v })} placeholder="Dose, e.g. 500 mg" />
          <ChipRow options={FREQUENCIES.map((f) => ({ value: f, label: f }))} value={m.frequency} onChange={(v) => set(i, { frequency: v })} />
          <ChipRow options={DURATIONS.map((f) => ({ value: f, label: f }))} value={m.duration} onChange={(v) => set(i, { duration: v })} />
          <LinkButton label="Remove" tone="danger" onPress={() => setMeds((xs) => xs.filter((_, n) => n !== i))} />
        </View>
      ))}
      <LinkButton
        label={t("consult.dAddMedicine")}
        onPress={() => setMeds((xs) => [...xs, { medicineName: "", dosage: "", frequency: FREQUENCIES[1]!, duration: DURATIONS[1]! }])}
      />
      <ErrorText>{error}</ErrorText>
      <Button label={t("consult.dEndAndSend")} loading={busy} disabled={summary.trim().length < 3} onPress={() => void submit()} />
    </Panel>
  );
}
