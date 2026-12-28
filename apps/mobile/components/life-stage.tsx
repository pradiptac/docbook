import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ErrorText, Field } from "@/components/ui";
import { isValidYmd } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** "2026-12-25" → "25/12/2026" (the house date format). */
export function dmy(ymd: string | null | undefined) {
  if (!ymd) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ymd;
}

/** Typed digits → "dd/mm/yyyy" as you type. */
function maskDmy(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "25/12/2026" → "2026-12-25", or null when incomplete or not a real date. */
export function ymdFromDmy(value: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!m) return null;
  const ymd = `${m[3]}-${m[2]}-${m[1]}`;
  return isValidYmd(ymd) ? ymd : null;
}

/**
 * A dd/mm/yyyy date field. `value` and `onChange` use YYYY-MM-DD ("" when
 * empty or not yet a full, real date); `min`/`max` are YYYY-MM-DD too.
 */
export function DateInput({
  value,
  onChange,
  min,
  max,
  placeholder = "dd/mm/yyyy",
  problemText,
  label,
}: {
  value: string;
  onChange: (ymd: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  /** Said for any wrong date, in place of the English sentences below. */
  problemText?: string;
  /** What a screen reader calls the field. */
  label?: string;
}) {
  const [text, setText] = useState(dmy(value));
  useEffect(() => {
    // Follow outside changes (for example a form reset) without fighting the typing.
    if ((ymdFromDmy(text) ?? "") !== value) setText(dmy(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const ymd = ymdFromDmy(text);
  const problem =
    text.length === 10 && !ymd
      ? "Not a real date."
      : ymd && max && ymd > max
        ? `Use a date on or before ${dmy(max)}.`
        : ymd && min && ymd < min
          ? `Use a date on or after ${dmy(min)}.`
          : null;
  return (
    <View style={{ gap: 4 }}>
      <Field
        value={text}
        placeholder={placeholder}
        accessibilityLabel={label}
        keyboardType="number-pad"
        maxLength={10}
        onChangeText={(raw) => {
          const next = maskDmy(raw);
          setText(next);
          const y = ymdFromDmy(next);
          onChange(y && !(max && y > max) && !(min && y < min) ? y : "");
        }}
      />
      {problem ? <ErrorText>{problemText ?? problem}</ErrorText> : null}
    </View>
  );
}

/** A small coloured stat: icon tile beside a label and a big value. */
export function StatTile({
  icon,
  hue,
  label,
  value,
  hint,
}: {
  icon: IconName;
  hue: Hue;
  label: string;
  value: string;
  hint?: string | null;
}) {
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: "46%",
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: colors.panel,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 10,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: hues[hue].soft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={18} color={hues[hue].ink} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
        <Text
          style={{ color: colors.ink, fontSize: 17, fontWeight: "700" }}
          numberOfLines={1}
        >
          {value}
        </Text>
        {hint ? (
          <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={2}>
            {hint}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Rounded coloured label, e.g. "3 overdue". */
export function Badge({ text, hue }: { text: string; hue: Hue }) {
  return (
    <Text
      style={{
        alignSelf: "flex-start",
        backgroundColor: hues[hue].soft,
        color: hues[hue].ink,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 3,
        fontSize: 12,
        fontWeight: "600",
        overflow: "hidden",
      }}
    >
      {text}
    </Text>
  );
}

/** Icon tile beside text, for list rows. */
export function IconTile({
  icon,
  hue,
  size = 34,
}: {
  icon: IconName;
  hue: Hue;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        backgroundColor: hues[hue].soft,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={Math.round(size / 2)} color={hues[hue].ink} />
    </View>
  );
}

/** A simple horizontal progress bar. */
export function ProgressBar({
  value,
  hue = "rose",
}: {
  value: number;
  hue?: Hue;
}) {
  return (
    <View
      style={{
        height: 8,
        borderRadius: 999,
        backgroundColor: colors.greySoft,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          height: "100%",
          backgroundColor: hues[hue].ink,
          borderRadius: 999,
        }}
      />
    </View>
  );
}
