import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack, useLocalSearchParams } from "expo-router";
import type { VisitThread } from "@docbook/api-client";
import { Button, ErrorText, Field, Muted, Notice, StateView } from "@/components/ui";
import { QuickReplyPicker } from "@/components/doctor-tools";
import { api } from "@/lib/api";
import { openSignedFile } from "@/lib/files";
import { formatIst, formatIstShort } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const REASONS: Record<string, string> = {
  off: "This doctor doesn't take messages.",
  not_completed: "You can write after your visit.",
  closed: "Messages for this visit are closed.",
  limit: "You've reached the message limit for this visit. Please book a follow-up.",
  waiting: "Please wait for the doctor to reply.",
  no_question: "The patient hasn't asked anything yet.",
};

/** Visit message thread, for the patient or the doctor of the visit. */
export default function MessagesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const handle = useErrorHandler();
  const thread = useLoad<VisitThread>(() => api.getVisitThread(id), [id], {
    fallback: "Could not load messages.",
    pollMs: 30_000,
  });
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const t = thread.data;

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    try {
      thread.setData(await api.postVisitMessage(id, body));
      setDraft("");
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    } catch (err) {
      setError(handle(err, "Could not send. Try again."));
    } finally {
      setSending(false);
    }
  }

  /** Plan E1: a photo (rash, wound, swelling) with the typed text as its caption. */
  async function sendPhoto() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["image/jpeg", "image/png", "image/webp"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    const file = res.canceled ? null : res.assets[0];
    if (!file) return;
    setSending(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "image/jpeg" } as unknown as Blob);
      if (draft.trim()) form.append("caption", draft.trim());
      thread.setData(await api.postVisitPhoto(id, form));
      setDraft("");
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    } catch (err) {
      setError(handle(err, "Could not send the photo. Try again."));
    } finally {
      setSending(false);
    }
  }

  const other = t ? (t.role === "patient" ? t.doctorName : t.patientName) : "Messages";
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 96 : 0}
    >
      <Stack.Screen options={{ title: other, headerTitle: other }} />
      <ScrollView
        ref={scroller}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
      >
        <StateView
          loading={thread.loading}
          error={thread.error}
          onRetry={() => void thread.reload()}
          empty={Boolean(t && t.messages.length === 0)}
          emptyText={t?.role === "patient" ? "Ask a short question about your visit. The doctor replies here." : "No messages yet."}
        >
          {t ? (
            <>
              <Muted>Visit on {formatIst(t.visitAt)}</Muted>
              {t.messages.map((m) => {
                const mine = (t.role === "doctor") === m.fromDoctor;
                return (
                  <View
                    key={m.id}
                    style={{
                      alignSelf: mine ? "flex-end" : "flex-start",
                      maxWidth: "85%",
                      backgroundColor: mine ? colors.primary : colors.panel,
                      borderWidth: mine ? 0 : 1,
                      borderColor: colors.border,
                      borderRadius: 16,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      gap: 2,
                    }}
                  >
                    {m.photoUrl ? (
                      <Pressable
                        onPress={() =>
                          void openSignedFile(api.healthRecordUrl(m.photoUrl!), `photo-${m.id}.jpg`).catch(() =>
                            setError("Could not open the photo."),
                          )
                        }
                        accessibilityRole="button"
                        accessibilityLabel="Open photo"
                        style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 }}
                      >
                        <Ionicons name="image-outline" size={18} color={mine ? colors.onPrimary : colors.primary} />
                        <Text style={{ color: mine ? colors.onPrimary : colors.primary, fontWeight: "600" }}>Photo · tap to open</Text>
                      </Pressable>
                    ) : null}
                    {m.body ? <Text style={{ color: mine ? colors.onPrimary : colors.ink, fontSize: 15, lineHeight: 21 }}>{m.body}</Text> : null}
                    <Text style={{ color: mine ? colors.onPrimary : colors.muted, opacity: mine ? 0.85 : 1, fontSize: 11 }}>{formatIstShort(m.at)}</Text>
                  </View>
                );
              })}
            </>
          ) : null}
        </StateView>
      </ScrollView>
      {t ? (
        <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.panel }}>
          <ErrorText>{error}</ErrorText>
          {t.canWrite ? (
            <>
              {t.role === "patient" ? (
                <Muted>
                  {t.remaining} message{t.remaining === 1 ? "" : "s"} left · open until {formatIstShort(t.windowEndsAt)}
                  {t.hours ? ` · replies ${t.hours}` : ""}
                </Muted>
              ) : (
                <QuickReplyPicker patient={t.patientName} doctor={t.doctorName} onPick={setDraft} />
              )}
              <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
                <View style={{ flex: 1 }}>
                  <Field value={draft} onChangeText={setDraft} placeholder="Write a message" multiline maxLength={1000} />
                </View>
                <Pressable
                  onPress={() => void sendPhoto()}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel="Send a photo"
                  style={{ height: 44, width: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.mint }}
                >
                  <Ionicons name="camera-outline" size={20} color={colors.primary} />
                </Pressable>
                <Button label="Send" compact loading={sending} disabled={!draft.trim()} onPress={() => void send()} />
              </View>
              {t.role === "patient" ? <Muted>For emergencies, call 112 or go to the nearest hospital.</Muted> : null}
            </>
          ) : (
            <Notice tone="grey">{REASONS[t.reason ?? "closed"] ?? "You can't write here."}</Notice>
          )}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
