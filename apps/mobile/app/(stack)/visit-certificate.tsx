import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { CertificateKind, CertificateView } from "@docbook/api-client";
import { CertificateActions, certificatePeriod } from "@/components/certificates";
import { DateInput } from "@/components/life-stage";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  IconTile,
  Label,
  Muted,
  Notice,
  Panel,
  Pill,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate, istYmdOf } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const KINDS = [
  { value: "SICK_LEAVE", label: "Rest (sick leave)" },
  { value: "FITNESS", label: "Fit to resume" },
] as const;
const REST_DAYS = [1, 2, 3, 5, 7, 14].map((n) => ({ value: n, label: n === 1 ? "1 day" : `${n} days` }));
const addDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Write a sick-leave or fitness certificate for one visit: `?visit=<id>&name=<patient>&at=<visit time>`. */
export default function VisitCertificateScreen() {
  const { visit, name, at } = useLocalSearchParams<{ visit: string; name?: string; at?: string }>();
  const fail = useErrorHandler();
  const visitDay = at ? istYmdOf(at) : istYmdOf(new Date().toISOString());
  const [kind, setKind] = useState<CertificateKind>("SICK_LEAVE");
  const [from, setFrom] = useState(visitDay);
  const [to, setTo] = useState(addDays(visitDay, 2));
  const [fit, setFit] = useState(addDays(visitDay, 1));
  const [diagnosis, setDiagnosis] = useState("");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const list = useLoad<CertificateView[]>(() => api.listVisitCertificates(visit), [visit], { fallback: "Could not load certificates." });
  const earliest = addDays(visitDay, -7);
  const days = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1 : 0;

  async function issue() {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const c = await api.issueCertificate({
        appointmentId: visit,
        kind,
        ...(kind === "SICK_LEAVE" ? { restFrom: from, restTo: to } : { fitFrom: fit }),
        diagnosis,
        remarks,
      });
      setDone(`${c.title} ${c.certNumber} issued. The patient has been told.`);
      setRemarks("");
      await list.reload({ silent: true });
    } catch (e) {
      setError(fail(e, "Could not issue the certificate."));
    }
    setBusy(false);
  }

  return (
    <ScrollScreen>
      <Panel style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <IconTile icon="document-text-outline" tone="sky" size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: colors.ink }]}>{name || "New certificate"}</Text>
            <Muted>{`Visit on ${formatIstDate(`${visitDay}T06:00:00Z`)}`}</Muted>
          </View>
        </View>
        <ChipRow options={KINDS} value={kind} onChange={setKind} wrap />
        {kind === "SICK_LEAVE" ? (
          <>
            <Label>Rest from</Label>
            <DateInput
              value={from}
              min={earliest}
              label="Rest from"
              onChange={(v) => {
                setFrom(v);
                if (v && days > 0) setTo(addDays(v, days - 1));
              }}
            />
            <ChipRow options={REST_DAYS} value={days} onChange={(n) => from && setTo(addDays(from, n - 1))} />
            <Label>Rest until (last day)</Label>
            <DateInput value={to} min={from || earliest} label="Rest until" onChange={setTo} />
          </>
        ) : (
          <>
            <Label>Fit from</Label>
            <DateInput value={fit} min={earliest} label="Fit from" onChange={setFit} />
          </>
        )}
        <Label>Reason (optional, printed on the certificate)</Label>
        <Field
          value={diagnosis}
          onChangeText={setDiagnosis}
          maxLength={200}
          placeholder="For example: viral fever"
          accessibilityLabel="Reason"
        />
        <Label>Remarks (optional)</Label>
        <Field
          value={remarks}
          onChangeText={setRemarks}
          maxLength={500}
          multiline
          placeholder="For example: avoid lifting weights"
          accessibilityLabel="Remarks"
        />
        <ErrorText>{error}</ErrorText>
        {done ? <Notice tone="mint">{done}</Notice> : null}
        <Button label="Sign and issue" loading={busy} disabled={kind === "SICK_LEAVE" ? days < 1 : !fit} onPress={() => void issue()} />
        <Muted>It carries your name, registration number and a QR code anyone can check.</Muted>
      </Panel>
      <StateView loading={list.loading} error={list.error} onRetry={() => void list.reload()}>
        {list.data?.length ? (
          <>
            <SectionTitle>Issued for this visit</SectionTitle>
            {list.data.map((c) => (
              <Panel key={c.id} style={{ gap: 8 }}>
                <Text style={[type.headline, { color: colors.ink }]}>{c.title}</Text>
                <Muted>{`${c.certNumber} · ${certificatePeriod(c)}`}</Muted>
                <View style={{ flexDirection: "row" }}>
                  <Pill label={c.revokedAt ? "Withdrawn" : "Valid"} tone={c.revokedAt ? "grey" : "mint"} />
                </View>
                <CertificateActions c={c} onChanged={() => void list.reload({ silent: true })} />
              </Panel>
            ))}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
