import { useMemo, useState } from "react";
import { Alert, Share, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  CabinetItem,
  CabinetStatus,
  FamilyMemberDto,
  ShareLinkItem,
} from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan E3: medicines kept at home, with expiry dates, and a link to the current medicine list. */

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const LOOK: Record<
  CabinetStatus,
  { hue: Hue; icon: "warning-outline" | "medical-outline" }
> = {
  expired: { hue: "rose", icon: "warning-outline" },
  soon: { hue: "amber", icon: "medical-outline" },
  ok: { hue: "teal", icon: "medical-outline" },
  unknown: { hue: "sky", icon: "medical-outline" },
};

/** "2027-03-31" → "31/03/2027" */
function ymd(key: string) {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

function expiryLine(i: CabinetItem) {
  if (!i.usableUntil) return "No expiry added";
  if (i.status === "expired") return `Expired ${ymd(i.usableUntil)}`;
  if (i.status === "soon")
    return `Use by ${ymd(i.usableUntil)} · ${i.daysLeft} ${i.daysLeft === 1 ? "day" : "days"} left`;
  return `Use by ${ymd(i.usableUntil)}`;
}

function cap(s: string) {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

function CabinetRow({
  item,
  onRemove,
}: {
  item: CabinetItem;
  onRemove: () => void;
}) {
  const look = LOOK[item.status];
  const meta = [item.form ? cap(item.form) : null, item.quantity, item.note]
    .filter(Boolean)
    .join(" · ");
  return (
    <Panel
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 10,
      }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          backgroundColor: hues[look.hue].soft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={look.icon} size={18} color={hues[look.hue].ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{ color: colors.ink, fontWeight: "700" }}
          numberOfLines={1}
        >
          {item.name}
          {item.strength ? (
            <Text
              style={{ color: colors.muted, fontWeight: "400" }}
            >{` ${item.strength}`}</Text>
          ) : null}
        </Text>
        {meta ? (
          <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        <Text
          style={{ color: hues[look.hue].ink, fontSize: 12, fontWeight: "600" }}
        >
          {expiryLine(item)}
        </Text>
      </View>
      <LinkButton label="Remove" tone="muted" onPress={onRemove} />
    </Panel>
  );
}

function AddForm({ forms, onSaved }: { forms: string[]; onSaved: () => void }) {
  const handle = useErrorHandler();
  const year = new Date().getFullYear();
  const [name, setName] = useState("");
  const [strength, setStrength] = useState("");
  const [form, setForm] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("");
  const [month, setMonth] = useState<number | null>(null);
  const [yy, setYy] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.addCabinetItem({
        name: name.trim(),
        strength: strength.trim() || null,
        form,
        quantity: quantity.trim() || null,
        expiresOn:
          month && yy ? `${yy}-${String(month).padStart(2, "0")}` : null,
      });
      setName("");
      setStrength("");
      setForm(null);
      setQuantity("");
      setMonth(null);
      setYy(null);
      onSaved();
    } catch (err) {
      setError(handle(err, "Could not add the medicine."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading
        icon="add-circle-outline"
        hue="peach"
        title="Add to cabinet"
        hint="Copy the name and the expiry month from the strip."
      />
      <Label>Medicine name</Label>
      <Field
        value={name}
        onChangeText={(v) => setName(v.slice(0, 80))}
        placeholder="e.g. Dolo 650"
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Label>Strength</Label>
          <Field
            value={strength}
            onChangeText={(v) => setStrength(v.slice(0, 30))}
            placeholder="650 mg"
          />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Label>How many</Label>
          <Field
            value={quantity}
            onChangeText={(v) => setQuantity(v.slice(0, 30))}
            placeholder="10 tablets"
          />
        </View>
      </View>
      <Label>Form</Label>
      <ChipRow
        options={forms.map((f) => ({ value: f, label: cap(f) }))}
        value={form}
        onChange={(v) => setForm(v === form ? null : v)}
      />
      <Label>Expiry month</Label>
      <ChipRow
        options={MONTHS.map((m, i) => ({ value: i + 1, label: m }))}
        value={month}
        onChange={setMonth}
      />
      <ChipRow
        options={Array.from({ length: 6 }, (_, i) => ({
          value: year - 1 + i,
          label: String(year - 1 + i),
        }))}
        value={yy}
        onChange={setYy}
      />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Save"
        onPress={() => void save()}
        loading={busy}
        disabled={name.trim().length < 2 || Boolean(month) !== Boolean(yy)}
      />
    </Panel>
  );
}

const EXPIRY = [
  { value: "24h" as const, label: "24 hours" },
  { value: "3d" as const, label: "3 days" },
  { value: "7d" as const, label: "7 days" },
  { value: "30d" as const, label: "30 days" },
];

function ShareList() {
  const handle = useErrorHandler();
  const family = useLoad<FamilyMemberDto[]>(
    () => api.listFamilyMembers().catch(() => []),
    [],
  );
  const links = useLoad<ShareLinkItem[]>(
    () =>
      api
        .listShareLinks()
        .then((r) =>
          r.results.filter(
            (l) => l.kind === "medicines" && l.state === "active",
          ),
        ),
    [],
  );
  const people = useMemo(
    () => [
      { value: "self", label: "Me" },
      ...(family.data ?? [])
        .filter((m) => m.relationship !== "SELF")
        .map((m) => ({ value: m.id, label: m.fullName })),
    ],
    [family.data],
  );
  const [member, setMember] = useState("self");
  const [expiry, setExpiry] = useState<(typeof EXPIRY)[number]["value"]>("7d");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function make() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.createShareLink({
        member,
        expiry,
        kind: "medicines",
        label: "Medicine list",
      });
      await links.reload({ silent: true });
      await Share.share({
        message: `My current medicines and allergies: ${api.shareLinkUrl("medicines", r.token)}`,
      });
    } catch (err) {
      setError(handle(err, "Could not make the link."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading
        icon="share-social-outline"
        hue="sky"
        title="Share your medicine list"
        hint="A link that shows only current medicines and allergies, for a pharmacist, a new doctor or family."
      />
      {people.length > 1 ? (
        <>
          <Label>For</Label>
          <ChipRow options={people} value={member} onChange={setMember} />
        </>
      ) : null}
      <Label>Works for</Label>
      <ChipRow options={EXPIRY} value={expiry} onChange={setExpiry} />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Make link and share"
        onPress={() => void make()}
        loading={busy}
      />
      {(links.data ?? []).map((l) => (
        <View
          key={l.id}
          style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
        >
          <Ionicons name="link-outline" size={16} color={hues.sky.ink} />
          <Text style={{ flex: 1, color: colors.muted, fontSize: 13 }}>
            {`${l.personName} · until ${formatIstDate(l.expiresAt)} · opened ${l.viewCount}×`}
          </Text>
          <LinkButton
            label="Turn off"
            tone="danger"
            onPress={() =>
              void api
                .revokeShareLink(l.id)
                .then(() => links.reload({ silent: true }))
            }
          />
        </View>
      ))}
    </Panel>
  );
}

export default function CabinetScreen() {
  const data = useLoad(() => api.medicineCabinet(), [], {
    fallback: "Could not load your medicine cabinet.",
  });
  const counts = data.data?.counts;

  function remove(i: CabinetItem) {
    Alert.alert(`Remove ${i.name}?`, undefined, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          void api.removeCabinetItem(i.id).then((d) => data.setData(d)),
      },
    ]);
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Medicine cabinet", headerTitle: "Medicine cabinet" }}
      />
      <Muted>
        What you keep at home. We remind you a month before anything expires,
        and point out when a new prescription asks for something you already
        have.
      </Muted>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {data.data ? (
          <>
            {counts?.total ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[
                  { n: counts.total, label: "at home", hue: "teal" as Hue },
                  {
                    n: counts.soon,
                    label: "expiring soon",
                    hue: "amber" as Hue,
                  },
                  { n: counts.expired, label: "expired", hue: "rose" as Hue },
                ]
                  .filter((c) => c.n)
                  .map((c) => (
                    <Text
                      key={c.label}
                      style={{
                        backgroundColor: hues[c.hue].soft,
                        color: hues[c.hue].ink,
                        borderRadius: 999,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        fontSize: 12,
                        fontWeight: "600",
                        overflow: "hidden",
                      }}
                    >{`${c.n} ${c.label}`}</Text>
                  ))}
              </View>
            ) : null}
            {data.data.items.map((i) => (
              <CabinetRow key={i.id} item={i} onRemove={() => remove(i)} />
            ))}
            {!data.data.items.length ? (
              <Notice tone="grey">
                Nothing here yet. Add the medicines you keep at home.
              </Notice>
            ) : null}
            {counts?.expired ? (
              <Panel
                style={{
                  gap: 6,
                  backgroundColor: hues.rose.soft,
                  borderColor: hues.rose.soft,
                }}
              >
                <Text style={{ color: hues.rose.ink, fontSize: 13 }}>
                  Don&apos;t take expired medicines. Throw them away safely,
                  then clear them here.
                </Text>
                <Button
                  compact
                  variant="ghost"
                  label={`Remove ${counts.expired} expired`}
                  onPress={() =>
                    void api
                      .removeExpiredCabinetItems()
                      .then((d) => data.setData(d))
                  }
                />
              </Panel>
            ) : null}
            <AddForm
              forms={data.data.forms}
              onSaved={() => void data.reload({ silent: true })}
            />
          </>
        ) : null}
      </StateView>
      <ShareList />
    </ScrollScreen>
  );
}
