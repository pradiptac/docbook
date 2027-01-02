import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import type { DoctorOpinionView, OpinionSettingsView } from "@docbook/api-client";
import { OPINION_STATUS } from "@/components/certificates";
import { PhoneList } from "@/components/phone-list";
import { Button, ButtonRow, ErrorText, Field, IconTile, Label, Muted, Notice, Panel, Pill, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate, formatIstShort, rupees } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Written second opinions: the doctor's price, and the questions to answer, soonest due first. */
export default function DoctorOpinionsScreen() {
  const data = useLoad<{ items: DoctorOpinionView[]; settings: OpinionSettingsView }>(
    async () => {
      const [list, settings] = await Promise.all([api.listDoctorOpinions(), api.getOpinionSettings()]);
      return { items: list.items, settings };
    },
    [],
    { fallback: "Could not load second opinions." },
  );
  const d = data.data;
  return (
    <ScrollScreen>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            <PriceCard settings={d.settings} onSaved={(settings) => data.setData((p) => (p ? { ...p, settings } : p))} />
            <PhoneList
              id="second-opinions"
              titleLabel="Patient"
              rows={d.items.map((o) => ({
                id: o.id,
                title: o.patientName,
                icon: "document-text-outline",
                hue: "lavender",
                onPress: () => router.push(`/doctor-opinion?id=${encodeURIComponent(o.id)}`),
                cells: {
                  question: o.question.length > 120 ? `${o.question.slice(0, 120)}…` : o.question,
                  due: o.status === "OPEN" && o.dueAt ? formatIstShort(o.dueAt) : null,
                  asked: formatIstDate(o.createdAt),
                  receive: rupees(o.doctorSharePaise),
                  status: OPINION_STATUS[o.status]?.label ?? o.status,
                },
                tags: <Pill label={OPINION_STATUS[o.status]?.label ?? o.status} tone={OPINION_STATUS[o.status]?.tone ?? "grey"} />,
              }))}
              columns={[
                { id: "question", label: "Question" },
                { id: "due", label: "Reply by" },
                { id: "asked", label: "Asked" },
                { id: "receive", label: "You receive" },
                { id: "status", label: "Status", off: true },
              ]}
              searchPlaceholder="Search by patient or question"
              emptyText="Questions from patients appear here."
            />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function PriceCard({ settings: s, onSaved }: { settings: OpinionSettingsView; onSaved: (s: OpinionSettingsView) => void }) {
  const fail = useErrorHandler();
  const [fee, setFee] = useState(s.feePaise == null ? "" : String(s.feePaise / 100));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const n = Number(fee);
  async function save(paise: number | null) {
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      onSaved(await api.setOpinionFee(paise));
      if (paise == null) setFee("");
      setMsg(paise == null ? "You no longer offer second opinions." : "Price saved.");
    } catch (e) {
      setError(fail(e, "Could not save the price."));
    }
    setBusy(false);
  }
  return (
    <Panel style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        <IconTile icon="pricetag-outline" tone="amber" size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>Your price</Text>
          <Muted>{`You receive ${s.doctorSharePct}%. Reply within ${s.replyHours} hours, or the patient is refunded.`}</Muted>
        </View>
      </View>
      {!s.enabled ? <Notice tone="amber">Second opinions are switched off on DoctorX right now.</Notice> : null}
      <Label>Price in rupees (100 to 20,000)</Label>
      <Field
        value={fee}
        onChangeText={(v) => setFee(v.replace(/\D/g, ""))}
        keyboardType="number-pad"
        maxLength={5}
        placeholder="For example: 800"
        accessibilityLabel="Price in rupees"
      />
      <ErrorText>{error}</ErrorText>
      {msg ? <Notice tone="mint">{msg}</Notice> : null}
      <ButtonRow>
        <Button compact label="Save price" loading={busy} disabled={!fee || n * 100 === s.feePaise} onPress={() => void save(n * 100)} />
        {s.feePaise != null ? (
          <Button compact variant="ghost" label="Stop offering" disabled={busy} onPress={() => void save(null)} />
        ) : null}
      </ButtonRow>
    </Panel>
  );
}
