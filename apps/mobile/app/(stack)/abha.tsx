import { useState } from "react";
import { Alert, Text } from "react-native";
import { Button, ChipRow, ErrorText, Field, Label, Muted, Notice, Panel, Pill, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Link an ABHA (Ayushman Bharat Health Account) number or address. */
export default function AbhaScreen() {
  const handle = useErrorHandler();
  const abha = useLoad(() => api.getAbha(), [], { fallback: "Could not load your ABHA details." });
  const [mode, setMode] = useState<"number" | "address">("number");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const linked = Boolean(abha.data?.abhaNumber || abha.data?.abhaAddress);

  async function run(fn: () => Promise<unknown>, done: string, fallback: string) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await fn();
      setValue("");
      setNote(done);
      await abha.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollScreen>
      <Muted>Link your ABHA to keep records from Docbook visits in your national health account.</Muted>
      <StateView loading={abha.loading} error={abha.error} onRetry={() => void abha.reload()}>
        {abha.data ? (
          <>
            {note ? <Notice>{note}</Notice> : null}
            {linked ? (
              <Panel>
                <Pill label={abha.data.abhaVerified ? "Verified" : "Linked"} tone={abha.data.abhaVerified ? "mint" : "teal"} />
                {abha.data.abhaNumber ? <Text style={{ color: colors.ink, fontSize: 17, fontWeight: "700" }}>{abha.data.abhaNumber}</Text> : null}
                {abha.data.abhaAddress ? <Text style={{ color: colors.ink }}>{abha.data.abhaAddress}</Text> : null}
                {abha.data.abhaLinkedAt ? <Muted>Linked {formatIst(abha.data.abhaLinkedAt)}</Muted> : null}
                <Button
                  label="Unlink ABHA"
                  variant="ghost"
                  loading={busy}
                  onPress={() =>
                    Alert.alert("Unlink ABHA?", "New visits will no longer be shared to your ABHA.", [
                      { text: "Keep linked", style: "cancel" },
                      { text: "Unlink", style: "destructive", onPress: () => void run(() => api.unlinkAbha(), "ABHA unlinked.", "Could not unlink.") },
                    ])
                  }
                />
              </Panel>
            ) : null}
            <Panel>
              <Label>{linked ? "Update ABHA" : "Link ABHA"}</Label>
              <ChipRow
                options={[
                  { value: "number", label: "ABHA number" },
                  { value: "address", label: "ABHA address" },
                ]}
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setValue("");
                }}
              />
              <Field
                value={value}
                onChangeText={setValue}
                autoCapitalize="none"
                keyboardType={mode === "number" ? "number-pad" : "email-address"}
                placeholder={mode === "number" ? "14-digit ABHA number" : "name@abdm"}
                maxLength={mode === "number" ? 17 : 64}
              />
              <ErrorText>{error}</ErrorText>
              <Button
                label={linked ? "Update" : "Link"}
                disabled={!value.trim()}
                loading={busy}
                onPress={() =>
                  void run(
                    () => api.linkAbha(mode === "number" ? { abhaNumber: value.trim() } : { abhaAddress: value.trim() }),
                    "ABHA linked.",
                    "Could not link this ABHA. Check the number and try again.",
                  )
                }
              />
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
