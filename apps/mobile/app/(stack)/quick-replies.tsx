import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack } from "expo-router";
import type { QuickReply } from "@docbook/api-client";
import {
  Button,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { colors, hues } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Doctor: saved replies for patient messages. {patient} and {doctor} fill in the names. */
export default function QuickRepliesScreen() {
  const handle = useErrorHandler();
  const data = useLoad(() => api.quickReplies(), [], {
    fallback: "Could not load quick replies.",
  });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(input: { title: string; body: string }) {
    setBusy(true);
    setError(null);
    try {
      await api.createQuickReply(input);
      setTitle("");
      setBody("");
      await data.reload();
    } catch (err) {
      setError(handle(err, "Could not save the reply."));
    } finally {
      setBusy(false);
    }
  }

  function remove(r: QuickReply) {
    Alert.alert("Delete this reply?", r.title, [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void api.deleteQuickReply(r.id).then(() => data.reload()),
      },
    ]);
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Quick replies", headerTitle: "Quick replies" }}
      />
      <Muted>
        Answer common questions in one tap from any patient message.{" "}
        {"{patient}"} becomes the patient's first name.
      </Muted>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {data.data ? (
          <>
            {data.data.replies.map((r) => (
              <Panel key={r.id} style={{ gap: 6 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Text
                    style={{ flex: 1, color: colors.ink, fontWeight: "700" }}
                  >
                    {r.title}
                  </Text>
                  <Text
                    style={{
                      color: hues.amber.ink,
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >{`Used ${r.uses}×`}</Text>
                </View>
                <Muted>{r.body}</Muted>
                <LinkButton
                  label="Delete"
                  tone="danger"
                  onPress={() => remove(r)}
                />
              </Panel>
            ))}
            <Panel style={{ gap: 8 }}>
              <TileHeading icon="flash-outline" hue="amber" title="New reply" />
              <Label>Title</Label>
              <Field
                value={title}
                onChangeText={(v) => setTitle(v.slice(0, 40))}
                placeholder="e.g. Report looks normal"
              />
              <Label>Message</Label>
              <Field
                value={body}
                onChangeText={(v) => setBody(v.slice(0, 1000))}
                placeholder="Hello {patient}, …"
                multiline
                style={{ minHeight: 90, textAlignVertical: "top" }}
              />
              <ErrorText>{error}</ErrorText>
              <Button
                label="Save reply"
                onPress={() =>
                  void save({ title: title.trim(), body: body.trim() })
                }
                loading={busy}
                disabled={title.trim().length < 2 || body.trim().length < 2}
              />
            </Panel>
            {data.data.starters.length ? (
              <>
                <SectionTitle>Ready-made replies</SectionTitle>
                {data.data.starters.map((s) => (
                  <Panel key={s.title} style={{ gap: 6 }}>
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>
                      {s.title}
                    </Text>
                    <Muted>{s.body}</Muted>
                    <LinkButton
                      label="Add to my replies"
                      onPress={() => void save(s)}
                      disabled={busy}
                    />
                  </Panel>
                ))}
              </>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
