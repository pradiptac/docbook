import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import {
  HEALTH_RECORD_KINDS,
  VITAL_SPECS,
  type HealthRecordItem,
  type HealthRecordKind,
  type VitalDto,
  type VitalType,
} from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Field,
  IconTile,
  type IconName,
  Label,
  LinkButton,
  ListRow,
  Muted,
  Notice,
  Panel,
  Pill,
  RowGroup,
  Screen,
  StateView,
  ToggleRow,
} from "@/components/ui";
import { LiveSharing } from "@/components/tourism-sharing";
import { api } from "@/lib/api";
import { extensionFor, openSignedFile } from "@/lib/files";
import { formatCalendarDate, formatIstShort, istIsoDate } from "@/lib/format";
import { openDocbookHref } from "@/lib/routes";
import { colors, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const KIND_LABEL: Record<string, string> = {
  lab_report: "Lab report",
  scan: "Scan",
  prescription: "Prescription",
  bill: "Bill",
  discharge: "Discharge summary",
  other: "Other",
};

/** Icon tile for each kind of file, in the calm multi-hue palette. */
const KIND_LOOK: Record<string, { icon: IconName; hue: Hue }> = {
  lab_report: { icon: "flask-outline", hue: "lavender" },
  scan: { icon: "scan-outline", hue: "sky" },
  prescription: { icon: "document-text-outline", hue: "teal" },
  bill: { icon: "receipt-outline", hue: "amber" },
  discharge: { icon: "clipboard-outline", hue: "peach" },
  other: { icon: "folder-outline", hue: "mint" },
};

const SUGAR_CONTEXT = [
  { value: "fasting", label: "Fasting" },
  { value: "after_meal", label: "After meal" },
  { value: "random", label: "Random" },
] as const;

const PILL_TONE: Partial<Record<Hue, "teal" | "sky" | "lavender" | "peach" | "mint" | "amber" | "rose">> = {
  teal: "teal",
  sky: "sky",
  lavender: "lavender",
  peach: "peach",
  mint: "mint",
  amber: "amber",
  rose: "rose",
};

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

type Tab = "files" | "vitals" | "timeline";

export default function HealthScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === "vitals" || params.tab === "timeline" ? params.tab : "files");
  const [member, setMember] = useState<string>("all");
  const family = useLoad(() => api.listFamilyMembers(), [], { fallback: "" });
  const record = useLoad(() => api.getHealthRecord(member), [member], { fallback: "Could not load your health record." });

  const memberOptions = useMemo(
    () => [
      { value: "all", label: "Everyone" },
      { value: "self", label: "Me" },
      ...(family.data ?? [])
        .filter((f) => f.relationship !== "SELF")
        .map((f) => ({ value: f.id, label: f.fullName.split(" ")[0] ?? f.fullName })),
    ],
    [family.data],
  );

  return (
    <Screen style={{ paddingBottom: 0, paddingTop: 8 }}>
      <ChipRow
        options={[
          { value: "files", label: "Files" },
          { value: "vitals", label: "Vitals" },
          { value: "timeline", label: "Timeline" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {memberOptions.length > 2 ? <ChipRow options={memberOptions} value={member} onChange={setMember} /> : null}
      <ScrollView
        refreshControl={<RefreshControl refreshing={record.refreshing} onRefresh={() => void record.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <StateView loading={record.loading} error={record.error} onRetry={() => void record.reload()}>
          {record.data ? (
            tab === "files" ? (
              <Files
                records={record.data.records}
                used={record.data.usedBytes}
                quota={record.data.quotaBytes}
                familyMemberId={member !== "all" && member !== "self" ? member : null}
                reload={record.reload}
              />
            ) : tab === "vitals" ? (
              <Vitals
                vitals={record.data.vitals}
                familyMemberId={member !== "all" && member !== "self" ? member : null}
                reload={record.reload}
              />
            ) : (
              <StateView loading={false} error={null} onRetry={() => undefined} empty={!record.data.timeline.length} emptyText="Visits, prescriptions and files appear here over time.">
                <RowGroup>
                  {record.data.timeline.map((t) => (
                    <ListRow
                      key={t.id}
                      icon={t.type === "visit" ? "medkit-outline" : t.type === "prescription" ? "document-text-outline" : t.type === "lab" ? "flask-outline" : "folder-outline"}
                      title={t.title}
                      subtitle={[formatCalendarDate(t.at.slice(0, 10), { year: true }), t.subtitle].filter(Boolean).join(" · ")}
                      onPress={t.href ? () => openDocbookHref(t.href, t.title) : undefined}
                    />
                  ))}
                </RowGroup>
              </StateView>
            )
          ) : null}
        </StateView>
        {tab === "files" ? <LiveSharing /> : null}
      </ScrollView>
    </Screen>
  );
}

function Files({
  records,
  used,
  quota,
  familyMemberId,
  reload,
}: {
  records: HealthRecordItem[];
  used: number;
  quota: number;
  familyMemberId: string | null;
  reload: () => Promise<void>;
}) {
  const handle = useErrorHandler();
  const [picked, setPicked] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [kind, setKind] = useState<HealthRecordKind>("lab_report");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function pick() {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    if (a.size != null && a.size > 10 * 1024 * 1024) {
      setError("Files can be up to 10 MB.");
      return;
    }
    setPicked(a);
    setTitle(a.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 120));
  }

  async function upload() {
    if (!picked) return;
    setBusy("upload");
    setError(null);
    setNote(null);
    try {
      const form = new FormData();
      // React Native sends a { uri, name, type } part as the file.
      form.append("file", {
        uri: picked.uri,
        name: picked.name,
        type: picked.mimeType ?? "application/octet-stream",
      } as unknown as Blob);
      form.append("kind", kind);
      form.append("recordDate", istIsoDate());
      if (title.trim()) form.append("title", title.trim());
      if (familyMemberId) form.append("familyMemberId", familyMemberId);
      await api.uploadHealthRecord(form);
      setPicked(null);
      setTitle("");
      setNote("File added to your health record.");
      await reload();
    } catch (err) {
      setError(handle(err, "Upload failed. Check your connection and try again."));
    } finally {
      setBusy(null);
    }
  }

  async function act(id: string, fn: () => Promise<unknown>, fallback: string) {
    setBusy(id);
    setError(null);
    try {
      await fn();
      await reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  function confirmDelete(r: HealthRecordItem) {
    Alert.alert("Delete this file?", r.title, [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void act(r.id, () => api.deleteHealthRecord(r.id), "Could not delete.") },
    ]);
  }

  return (
    <View style={{ gap: 10 }}>
      <Muted>
        {records.length} file{records.length === 1 ? "" : "s"} · {mb(used)} of {mb(quota)} used
      </Muted>
      {note ? <Notice>{note}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      {picked ? (
        <Panel>
          <Label>{picked.name}</Label>
          <ChipRow
            wrap
            options={HEALTH_RECORD_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] ?? k }))}
            value={kind}
            onChange={setKind}
          />
          <Field placeholder="Title" value={title} onChangeText={setTitle} maxLength={120} />
          <ButtonRow>
            <Button label="Upload" flex loading={busy === "upload"} onPress={() => void upload()} />
            <Button label="Cancel" variant="ghost" flex onPress={() => setPicked(null)} />
          </ButtonRow>
        </Panel>
      ) : (
        <Button label="Add a report or scan" onPress={() => void pick()} />
      )}
      <StateView loading={false} error={null} onRetry={() => undefined} empty={!records.length} emptyText="Add lab reports, scans and bills to keep them in one place.">
        {records.map((r) => (
          <Panel key={r.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <IconTile icon={(KIND_LOOK[r.kind] ?? KIND_LOOK.other!).icon} tone={(KIND_LOOK[r.kind] ?? KIND_LOOK.other!).hue} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }} numberOfLines={2}>
                  {r.title}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  Dated {formatCalendarDate(r.recordDate, { weekday: false, year: true })}
                  {r.source === "clinic" ? " · from your clinic" : ""} · {mb(r.sizeBytes)}
                </Text>
              </View>
              <Pill label={KIND_LABEL[r.kind] ?? r.kind} tone={PILL_TONE[(KIND_LOOK[r.kind] ?? KIND_LOOK.other!).hue] ?? "teal"} />
            </View>
            <ToggleRow
              label="Share with my doctors"
              hint="Doctors you visit can open it"
              value={r.sharedWithDoctors}
              disabled={busy === r.id}
              onChange={(v) => void act(r.id, () => api.updateHealthRecord(r.id, { sharedWithDoctors: v }), "Could not update sharing.")}
            />
            <View style={{ flexDirection: "row", gap: 20 }}>
              <LinkButton
                label="Open"
                disabled={busy === r.id}
                onPress={() =>
                  void act(
                    r.id,
                    () => openSignedFile(api.healthRecordUrl(r.url), `${r.title}.${extensionFor(r.contentType)}`, r.contentType),
                    "Could not open the file.",
                  )
                }
              />
              <LinkButton label="Delete" tone="muted" disabled={busy === r.id} onPress={() => confirmDelete(r)} />
            </View>
          </Panel>
        ))}
      </StateView>
    </View>
  );
}

function Vitals({
  vitals,
  familyMemberId,
  reload,
}: {
  vitals: VitalDto[];
  familyMemberId: string | null;
  reload: () => Promise<void>;
}) {
  const handle = useErrorHandler();
  const [type, setType] = useState<VitalType>("bp");
  const [v1, setV1] = useState("");
  const [v2, setV2] = useState("");
  const [context, setContext] = useState<string>("fasting");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const spec = VITAL_SPECS[type];

  const latest = useMemo(() => {
    const out = new Map<VitalType, VitalDto>();
    for (const v of vitals) if (!out.has(v.type)) out.set(v.type, v);
    return [...out.values()];
  }, [vitals]);

  const show = (v: VitalDto) =>
    `${v.type === "bp" ? `${v.value}/${v.value2 ?? "?"}` : v.value} ${VITAL_SPECS[v.type]?.unit ?? ""}`;

  async function save() {
    const a = Number(v1);
    const b = Number(v2);
    if (!Number.isFinite(a) || !v1.trim()) {
      setError("Enter a number.");
      return;
    }
    if (type === "bp" && (!Number.isFinite(b) || !v2.trim())) {
      setError("Enter both numbers, e.g. 120 / 80.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.addVital({
        type,
        value: a,
        ...(type === "bp" ? { value2: b } : {}),
        ...(type === "sugar" ? { context } : {}),
        ...(familyMemberId ? { familyMemberId } : {}),
      });
      setV1("");
      setV2("");
      await reload();
    } catch (err) {
      setError(handle(err, "Could not save the reading."));
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(v: VitalDto) {
    Alert.alert("Delete this reading?", show(v), [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void api
            .deleteVital(v.id)
            .then(reload)
            .catch((err: unknown) => setError(handle(err, "Could not delete."))),
      },
    ]);
  }

  return (
    <View style={{ gap: 10 }}>
      {latest.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {latest.map((v) => (
            <View key={v.type} style={{ flexGrow: 1, minWidth: "45%", backgroundColor: colors.panel, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 2 }}>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>{VITAL_SPECS[v.type]?.label ?? v.type}</Text>
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: "700" }}>{show(v)}</Text>
              <Text style={{ color: colors.muted, fontSize: 11 }}>{formatIstShort(v.takenAt)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Panel>
        <Label>Add a reading</Label>
        <ChipRow
          options={(Object.keys(VITAL_SPECS) as VitalType[]).map((k) => ({ value: k, label: VITAL_SPECS[k].label }))}
          value={type}
          onChange={(t) => {
            setType(t);
            setError(null);
          }}
        />
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Field keyboardType="decimal-pad" placeholder={type === "bp" ? "Upper (e.g. 120)" : spec.unit} value={v1} onChangeText={setV1} maxLength={6} />
          </View>
          {type === "bp" ? (
            <View style={{ flex: 1 }}>
              <Field keyboardType="number-pad" placeholder="Lower (e.g. 80)" value={v2} onChangeText={setV2} maxLength={4} />
            </View>
          ) : null}
          <Text style={{ color: colors.muted }}>{spec.unit}</Text>
        </View>
        {type === "sugar" ? <ChipRow options={SUGAR_CONTEXT} value={context} onChange={setContext} /> : null}
        <ErrorText>{error}</ErrorText>
        <Button label="Save reading" loading={saving} onPress={() => void save()} />
      </Panel>
      <StateView loading={false} error={null} onRetry={() => undefined} empty={!vitals.length} emptyText="Track BP, sugar, weight and more. Your doctor can see the trend.">
        <RowGroup title="Recent readings">
          {vitals.slice(0, 40).map((v) => (
            <ListRow
              key={v.id}
              title={`${VITAL_SPECS[v.type]?.label ?? v.type}: ${show(v)}`}
              subtitle={[formatIstShort(v.takenAt), v.context?.replace("_", " "), v.note].filter(Boolean).join(" · ")}
              right="Delete"
              onPress={() => confirmDelete(v)}
            />
          ))}
        </RowGroup>
      </StateView>
    </View>
  );
}
