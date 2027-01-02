import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { ButtonRow, Button, Chip, ErrorText, Field, IconTile, LinkButton, Muted, Panel, type IconName } from "@/components/ui";
import { toCsv } from "@/lib/csv";
import { istIsoDate } from "@/lib/format";
import { colors, type, type Hue } from "@/lib/theme";
import { errorMessage } from "@/lib/use-load";

const PAGE = 20;

export type PhoneColumn = { id: string; label: string; /** Starts hidden; "Columns" shows it. */ off?: boolean };
export type PhoneRow = {
  id: string;
  title: string;
  icon: IconName;
  hue: Hue;
  cells: Record<string, string | null | undefined>;
  onPress?: () => void;
  /** Pills under the title, and anything to show under the details. */
  tags?: ReactNode;
  actions?: ReactNode;
};

/** A list on the phone with search, pages, a choice of columns and export, like the tables on the web. */
export function PhoneList({
  id,
  rows,
  titleLabel,
  columns,
  searchPlaceholder,
  emptyText,
}: {
  /** Remembers the chosen columns, and names the export file. */
  id: string;
  rows: PhoneRow[];
  titleLabel: string;
  columns: PhoneColumn[];
  searchPlaceholder: string;
  emptyText: string;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [choosing, setChoosing] = useState(false);
  const [hidden, setHidden] = useState<string[]>(() => columns.filter((c) => c.off).map((c) => c.id));
  const [error, setError] = useState<string | null>(null);
  const storeKey = `docbook.columns.${id}`;

  useEffect(() => {
    let live = true;
    void Promise.resolve()
      .then(() => SecureStore.getItemAsync(storeKey))
      .then((raw) => {
        const v: unknown = raw ? JSON.parse(raw) : null;
        if (live && Array.isArray(v)) setHidden(v.filter((x): x is string => typeof x === "string"));
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [storeKey]);

  function toggle(col: string) {
    const next = hidden.includes(col) ? hidden.filter((x) => x !== col) : [...hidden, col];
    setHidden(next);
    void Promise.resolve()
      .then(() => SecureStore.setItemAsync(storeKey, JSON.stringify(next)))
      .catch(() => null);
  }

  const found = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return rows;
    return rows.filter((r) => {
      const text = [r.title, ...Object.values(r.cells)].join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [rows, q]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const at = Math.min(page, pages);
  const shown = columns.filter((c) => !hidden.includes(c.id));

  async function exportRows() {
    setError(null);
    const csv = toCsv(
      [titleLabel, ...shown.map((c) => c.label)],
      found.map((r) => [r.title, ...shown.map((c) => r.cells[c.id] ?? "")]),
    );
    const name = `${id}-${istIsoDate()}.csv`;
    try {
      if (Platform.OS === "web") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        a.download = name;
        a.click();
        URL.revokeObjectURL(a.href);
        return;
      }
      // Loaded here: the file parts of the app exist on phones only.
      const { shareTextFile } = await import("@/lib/files");
      await shareTextFile(name, csv, "text/csv");
    } catch (e) {
      setError(errorMessage(e, "Could not export the list."));
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <Field
        placeholder={searchPlaceholder}
        accessibilityLabel={searchPlaceholder}
        value={q}
        onChangeText={(v) => {
          setQ(v);
          setPage(1);
        }}
        autoCorrect={false}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <View style={{ flexGrow: 1 }}>
          <Muted>{found.length === rows.length ? `${rows.length} in total` : `${found.length} of ${rows.length}`}</Muted>
        </View>
        <Chip label="Columns" selected={choosing} onPress={() => setChoosing((v) => !v)} />
        <Chip label="Export" selected={false} disabled={!found.length} onPress={() => void exportRows()} />
      </View>
      {choosing ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {columns.map((c) => (
            <Chip key={c.id} label={c.label} selected={!hidden.includes(c.id)} onPress={() => toggle(c.id)} />
          ))}
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {found.length === 0 ? (
        <Panel>
          <Muted>{rows.length ? "Nothing matches your search." : emptyText}</Muted>
        </Panel>
      ) : null}
      {found.slice((at - 1) * PAGE, at * PAGE).map((r) => (
        <Panel key={r.id} style={{ gap: 8 }}>
          <Pressable
            onPress={r.onPress}
            disabled={!r.onPress}
            accessibilityRole={r.onPress ? "button" : undefined}
            style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}
          >
            <IconTile icon={r.icon} tone={r.hue} size={40} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[type.headline, { color: colors.ink }]}>{r.title}</Text>
              {r.tags ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{r.tags}</View> : null}
              {shown.map((c) =>
                r.cells[c.id] ? (
                  <Text key={c.id} style={[type.footnote, { color: colors.ink }]}>
                    <Text style={{ color: colors.muted }}>{`${c.label}: `}</Text>
                    {r.cells[c.id]}
                  </Text>
                ) : null,
              )}
            </View>
          </Pressable>
          {r.actions}
        </Panel>
      ))}
      {pages > 1 ? (
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 16 }}>
          {at > 1 ? <LinkButton label="‹ Previous" onPress={() => setPage(at - 1)} /> : null}
          <Muted>{`Page ${at} of ${pages}`}</Muted>
          {at < pages ? <LinkButton label="Next ›" onPress={() => setPage(at + 1)} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Asks once more before something that can't be undone. Shows `label` first, then `question` with yes and no; put it in a row that wraps. */
export function SureButton({
  label,
  question,
  yes,
  loading,
  disabled,
  onYes,
}: {
  label: string;
  question: string;
  yes: string;
  loading?: boolean;
  disabled?: boolean;
  onYes: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return <Button variant="ghost" compact label={label} disabled={disabled} loading={loading} onPress={() => setAsking(true)} />;
  return (
    <View style={{ gap: 8, width: "100%" }}>
      <Text style={[type.subhead, { color: colors.ink }]}>{question}</Text>
      <ButtonRow>
        <Button
          variant="danger"
          compact
          label={yes}
          loading={loading}
          onPress={() => {
            setAsking(false);
            onYes();
          }}
        />
        <Button variant="ghost" compact label="No, go back" onPress={() => setAsking(false)} />
      </ButtonRow>
    </View>
  );
}
