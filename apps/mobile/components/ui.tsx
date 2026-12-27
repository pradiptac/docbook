import type React from "react";
import type { ReactNode } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewProps,
} from "react-native";
import { colors, hueFor, hues, radius, shadow, spacing, onThemeChange, type Hue } from "@/lib/theme";
import { useTextScale } from "@/lib/simple-mode";

/** Plan H4: a style's font size (and line height) grown for Simple mode. */
function grown(style: { fontSize?: number; lineHeight?: number }, k: number) {
  if (k === 1) return null;
  return {
    fontSize: Math.round((style.fontSize ?? 15) * k),
    ...(style.lineHeight ? { lineHeight: Math.round(style.lineHeight * k) } : {}),
  };
}

export function Screen({ children, style, ...rest }: ViewProps) {
  return (
    <View style={[styles.screen, style]} {...rest}>
      {children}
    </View>
  );
}

/**
 * Scrollable screen that keeps focused inputs above the keyboard.
 * Use for forms and any screen whose content can outgrow small phones.
 */
export function ScrollScreen({
  children,
  refreshControl,
}: {
  children: ReactNode;
  refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"];
}) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 96 : 0}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const k = useTextScale();
  return <Text style={[styles.title, grown(styles.title, k)]}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  const k = useTextScale();
  return <Text style={[styles.muted, grown(styles.muted, k)]}>{children}</Text>;
}

export function Panel({ children, style, ...rest }: ViewProps) {
  return (
    <View style={[styles.panel, style]} {...rest}>
      {children}
    </View>
  );
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      {...props}
      style={[styles.field, props.style]}
    />
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  flex,
  compact,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  loading?: boolean;
  /** Share a ButtonRow equally. */
  flex?: boolean;
  /** Shorter button for dense lists. */
  compact?: boolean;
}) {
  const k = useTextScale();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.button,
        flex && { flex: 1 },
        compact && { minHeight: 40, paddingHorizontal: 12 },
        variant === "primary" && styles.buttonPrimary,
        variant === "ghost" && styles.buttonGhost,
        variant === "danger" && styles.buttonDanger,
        (disabled || loading) && styles.buttonDisabled,
        pressed && (variant === "primary" ? { backgroundColor: colors.primaryPressed, transform: [{ scale: 0.98 }] } : { opacity: 0.85 }),
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "ghost" ? colors.primary : colors.onPrimary} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            grown(styles.buttonLabel, k),
            variant === "ghost" && { color: colors.primaryInk },
            variant === "danger" && { color: colors.onPrimary },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** Selectable pill for pickers built from data (dates, slots, places). */
export function Chip({
  label,
  selected,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        disabled && styles.buttonDisabled,
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

/**
 * Loading, error + retry and empty states for a list or detail screen.
 * Children render once data is there (and not empty).
 */
export function StateView({
  loading,
  error,
  onRetry,
  empty,
  emptyText,
  emptyAction,
  children,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  empty?: boolean;
  emptyText?: string;
  emptyAction?: ReactNode;
  children?: ReactNode;
}) {
  if (loading) {
    return (
      <View style={styles.state} accessibilityLabel="Loading">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={[styles.panel, styles.stateBox]}>
        <Ionicons name="cloud-offline-outline" size={22} color={colors.muted} />
        <Text style={styles.stateText}>{error}</Text>
        <Button label="Try again" variant="ghost" onPress={onRetry} />
      </View>
    );
  }
  if (empty) {
    return (
      <View style={[styles.panel, styles.stateBox]}>
        <Ionicons name="leaf-outline" size={22} color={colors.primary} />
        <Text style={styles.stateText}>{emptyText ?? "Nothing here yet."}</Text>
        {emptyAction}
      </View>
    );
  }
  return <>{children}</>;
}

/** Tappable list row with optional icon, subtitle and right-hand text. */
export function ListRow({
  title,
  subtitle,
  right,
  icon,
  onPress,
  badge,
  external,
  tone,
}: {
  title: string;
  subtitle?: string | null;
  right?: string | null;
  icon?: IconName;
  onPress?: () => void;
  badge?: number;
  /** Opens a web page: shows a small globe instead of a chevron. */
  external?: boolean;
  /** Icon tile colour; by default a stable hue picked from the icon. */
  tone?: Hue;
}) {
  const hue = hues[tone ?? hueFor(icon ?? title)];
  const k = useTextScale();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.greySoft }]}
    >
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: hue.soft }]}>
          <Ionicons name={icon} size={19} color={hue.ink} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.rowTitle, grown(styles.rowTitle, k)]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, grown(styles.rowSubtitle, k)]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : null}
      {right ? <Text style={styles.rowRight}>{right}</Text> : null}
      {onPress ? (
        <Ionicons
          name={external ? "globe-outline" : "chevron-forward"}
          size={16}
          color={colors.muted}
        />
      ) : null}
    </Pressable>
  );
}

/** Soft tinted rounded square with a centred icon (quick actions, list rows, stats). */
export function IconTile({ icon, tone, size = 44 }: { icon: IconName; tone?: Hue; size?: number }) {
  const hue = hues[tone ?? hueFor(icon)];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        backgroundColor: hue.soft,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={Math.round(size * 0.48)} color={hue.ink} />
    </View>
  );
}

/** Grouped rows in one rounded card. */
export function RowGroup({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const k = useTextScale();
  return <Text style={[styles.sectionTitle, grown(styles.sectionTitle, k)]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  const k = useTextScale();
  return <Text style={[styles.label, grown(styles.label, k)]}>{children}</Text>;
}

export type PillTone = "teal" | "mint" | "grey" | "amber" | "red" | "sky" | "lavender" | "peach" | "rose";

const makePILL = (): Record<PillTone, { bg: string; fg: string }> => ({
  sky: { bg: hues.sky.soft, fg: hues.sky.ink },
  lavender: { bg: hues.lavender.soft, fg: hues.lavender.ink },
  peach: { bg: hues.peach.soft, fg: hues.peach.ink },
  rose: { bg: hues.rose.soft, fg: hues.rose.ink },
  teal: { bg: colors.primarySoft, fg: colors.primaryInk },
  mint: { bg: colors.mint, fg: colors.primaryInk },
  grey: { bg: colors.greySoft, fg: colors.muted },
  amber: { bg: colors.amberSoft, fg: colors.amber },
  red: { bg: colors.dangerSoft, fg: colors.danger },
});
let PILL = makePILL();
onThemeChange(() => {
  PILL = makePILL();
});

export function Pill({ label, tone = "teal" }: { label: string; tone?: PillTone }) {
  const c = PILL[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Text style={[styles.pillText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

/** Pill tone for an appointment status. */
export function statusTone(status: string): PillTone {
  if (status === "CONFIRMED" || status === "CHECKED_IN") return "teal";
  if (status === "IN_CONSULTATION" || status === "COMPLETED") return "mint";
  if (status === "HELD" || status === "PENDING_CONFIRMATION") return "amber";
  return "grey";
}

/** Horizontal, scrollable row of chips built from data. */
export function ChipRow<T extends string | number>({
  options,
  value,
  onChange,
  wrap,
}: {
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean }>;
  value: T | null | undefined;
  onChange: (v: T) => void;
  wrap?: boolean;
}) {
  const chips = options.map((o) => (
    <Chip
      key={String(o.value)}
      label={o.label}
      selected={o.value === value}
      disabled={o.disabled}
      onPress={() => onChange(o.value)}
    />
  ));
  if (wrap) return <View style={styles.chipWrap}>{chips}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingRight: 8, alignItems: "center" }}
    >
      {chips}
    </ScrollView>
  );
}

export function ToggleRow({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{label}</Text>
        {hint ? <Text style={styles.rowSubtitle}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.panel}
        accessibilityLabel={label}
      />
    </View>
  );
}

/** Calm inline note (info, success or caution). */
export function Notice({
  children,
  tone = "teal",
  icon,
}: {
  children: ReactNode;
  tone?: PillTone;
  icon?: IconName;
}) {
  const c = PILL[tone];
  return (
    <View style={[styles.notice, { backgroundColor: c.bg }]}>
      <Ionicons
        name={icon ?? (tone === "amber" || tone === "red" ? "information-circle-outline" : "checkmark-circle-outline")}
        size={18}
        color={c.fg}
      />
      <Text style={[styles.noticeText, { color: tone === "grey" ? colors.ink : c.fg }]}>{children}</Text>
    </View>
  );
}

/** Two or more buttons side by side. */
export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={styles.buttonRow}>{children}</View>;
}

/** Small text button for compact rows and headers. */
export function LinkButton({
  label,
  onPress,
  tone = "primary",
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "danger" | "muted";
  disabled?: boolean;
}) {
  const color = tone === "danger" ? colors.danger : tone === "muted" ? colors.muted : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      hitSlop={8}
      style={({ pressed }) => [{ paddingVertical: 6, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }]}
    >
      <Text style={{ color, fontWeight: "600", fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    state: {
      paddingVertical: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    stateBox: {
      alignItems: "center",
      paddingVertical: 20,
    },
    stateText: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 21,
      textAlign: "center",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      minHeight: 60,
      backgroundColor: colors.panel,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    rowTitle: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "500",
    },
    rowSubtitle: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 18,
    },
    rowRight: {
      color: colors.muted,
      fontSize: 13,
    },
    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: {
      color: colors.onPrimary,
      fontSize: 12,
      fontWeight: "600",
    },
    group: {
      borderRadius: radius.lg,
      overflow: "hidden",
      backgroundColor: colors.panel,
      ...shadow.card,
    },
    sectionTitle: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: "600",
      marginTop: 6,
    },
    label: {
      color: colors.ink,
      fontSize: 14,
      fontWeight: "600",
    },
    pill: {
      alignSelf: "flex-start",
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    pillText: {
      fontSize: 12,
      fontWeight: "600",
    },
    chipWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 6,
    },
    notice: {
      flexDirection: "row",
      gap: 8,
      alignItems: "flex-start",
      borderRadius: radius.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    noticeText: {
      flex: 1,
      fontSize: 14,
      lineHeight: 20,
    },
    buttonRow: {
      flexDirection: "row",
      gap: 8,
    },
    screen: {
      flex: 1,
      padding: spacing.screen,
      gap: 12,
    },
    scrollContent: {
      padding: spacing.screen,
      paddingBottom: spacing.screen * 2,
      gap: 12,
    },
    title: {
      fontSize: 26,
      fontWeight: "600",
      color: colors.ink,
    },
    muted: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.muted,
    },
    panel: {
      backgroundColor: colors.panel,
      borderRadius: radius.lg,
      padding: 16,
      gap: 10,
      ...shadow.card,
    },
    field: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.panel,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: colors.ink,
    },
    button: {
      borderRadius: radius.pill,
      minHeight: 50,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
    },
    buttonPrimary: {
      backgroundColor: colors.primary,
      ...shadow.button,
    },
    buttonGhost: {
      backgroundColor: colors.primarySoft,
    },
    buttonDanger: {
      backgroundColor: colors.danger,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonLabel: {
      color: colors.onPrimary,
      fontSize: 16,
      fontWeight: "600",
    },
    chip: {
      minHeight: 38,
      paddingHorizontal: 16,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.panel,
      justifyContent: "center",
      alignItems: "center",
    },
    chipSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    chipLabel: {
      color: colors.ink,
      fontSize: 14,
      fontWeight: "500",
    },
    chipLabelSelected: {
      color: colors.onPrimary,
      fontWeight: "600",
    },
    error: {
      color: colors.danger,
      fontSize: 14,
    },
  });
let styles = makeStyles();
onThemeChange(() => {
  styles = makeStyles();
});
