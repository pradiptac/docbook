import { useCallback, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  TourismBooking,
  TourismOption,
  TourismPartnerProgress,
  TourismPartnerRequest,
  TourismPartnerText,
  TourismPartnerType,
  TourismProviderKind,
  TourismQuestion,
  TourismQuote,
  TourismRequestStatus,
  TourismRequestText,
  TourismStatus,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import {
  IconTile,
  Panel,
  Pill,
  type IconName,
  type PillTone,
} from "@/components/ui";
import { formatIstDate, rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { LAB_STATUS_KEYS, LAB_STATUS_TONE } from "@/lib/labs";
import { useTextScale } from "@/lib/simple-mode";
import { colors, hues, radius, type Hue } from "@/lib/theme";
import {
  PARTNER_LOOK,
  PROVIDER_LOOK,
  STATUS_LOOK,
  day,
  languageName,
  tourismError,
  travelWindow,
  type T,
} from "@/lib/tourism";
import { isUnauthorized, useErrorHandler } from "@/lib/use-load";

/** Text sizes of the tourism cards, larger in Simple mode. */
export function useType() {
  const k = useTextScale();
  const size = (fontSize: number, lineHeight: number) => ({
    fontSize: Math.round(fontSize * k),
    lineHeight: Math.round(lineHeight * k),
  });
  return {
    title: { ...size(16, 22), fontWeight: "600" as const, color: colors.ink },
    strong: { ...size(14, 20), fontWeight: "600" as const, color: colors.ink },
    body: { ...size(14, 20), color: colors.ink },
    small: { ...size(12, 17), color: colors.muted },
    price: { ...size(20, 27), fontWeight: "700" as const, color: colors.ink },
  };
}

/** Icon beside the heading, then the content. */
export function TripCard({
  icon,
  hue,
  title,
  hint,
  children,
}: {
  icon: IconName;
  hue: Hue;
  title: string;
  hint?: string | null;
  children?: ReactNode;
}) {
  const type = useType();
  return (
    <Panel style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconTile icon={icon} tone={hue} size={40} />
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={type.title}>
            {title}
          </Text>
          {hint ? <Text style={type.small}>{hint}</Text> : null}
        </View>
      </View>
      {children}
    </Panel>
  );
}

/** A box inside a card; `hue` colours the edge. */
export function Box({
  hue,
  filled,
  children,
}: {
  hue?: Hue;
  filled?: boolean;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        gap: 10,
        padding: 12,
        borderRadius: radius.md,
        borderWidth: filled ? 0 : 1,
        borderColor: hue ? hues[hue].ink : colors.border,
        backgroundColor: filled
          ? hue
            ? hues[hue].soft
            : colors.greySoft
          : colors.panel,
      }}
    >
      {children}
    </View>
  );
}

/** A small icon beside a line of text. */
export function Line({
  icon,
  hue,
  muted,
  children,
}: {
  icon: IconName;
  hue?: Hue;
  muted?: boolean;
  children: ReactNode;
}) {
  const type = useType();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <Ionicons
        name={icon}
        size={18}
        color={hue ? hues[hue].ink : colors.muted}
        style={{ marginTop: 1 }}
      />
      <Text style={[type.body, { flex: 1 }, muted && { color: colors.muted }]}>
        {children}
      </Text>
    </View>
  );
}

/** Icon and label in one button, 44 points high. */
export function IconButton({
  icon,
  label,
  onPress,
  kind = "soft",
  busy,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  kind?: "main" | "soft" | "plain";
  busy?: boolean;
  disabled?: boolean;
}) {
  const type = useType();
  const off = Boolean(busy || disabled);
  const color = kind === "main" ? colors.onPrimary : colors.primaryInk;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: Boolean(busy) }}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        paddingHorizontal: kind === "plain" ? 10 : 16,
        paddingVertical: 8,
        borderRadius: 22,
        maxWidth: "100%",
        backgroundColor:
          kind === "main"
            ? pressed
              ? colors.primaryPressed
              : colors.primary
            : kind === "soft"
              ? colors.primarySoft
              : "transparent",
        opacity: off ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <Ionicons name={icon} size={17} color={color} />
      )}
      <Text style={[type.strong, { color, flexShrink: 1 }]}>{label}</Text>
    </Pressable>
  );
}

export function Buttons({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}

/** A box to tick before something is sent. Never ticked for the person. */
export function Tick({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: string;
}) {
  const type = useType();
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      style={{
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 4,
      }}
    >
      <Ionicons
        name={checked ? "checkbox" : "square-outline"}
        size={24}
        color={checked ? colors.primary : colors.muted}
      />
      <Text style={[type.strong, { flex: 1 }]}>{children}</Text>
    </Pressable>
  );
}

/** A line that opens more below it. */
export function Fold({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const type = useType();
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          alignSelf: "flex-start",
        }}
      >
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={16}
          color={colors.primaryInk}
        />
        <Text style={[type.strong, { color: colors.primaryInk }]}>{label}</Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

export function Problem({ children }: { children: string | null }) {
  const type = useType();
  if (!children) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={[type.body, { color: colors.danger }]}
    >
      {children}
    </Text>
  );
}

type FactRow = {
  icon: IconName;
  hue?: Hue;
  label: string;
  value: string | number | null;
  badge?: string;
  onPress?: () => void;
};

/** Icon, then a label above its value. A missing value says so. */
export function Facts({ rows }: { rows: FactRow[] }) {
  const t = useT();
  const type = useType();
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r) => (
        <View
          key={r.label}
          style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}
        >
          <Ionicons
            name={r.icon}
            size={18}
            color={hues[r.hue ?? "teal"].ink}
            style={{ marginTop: 2 }}
          />
          <View style={{ flex: 1 }}>
            <Text style={type.small}>{r.label}</Text>
            <Text
              style={[
                type.body,
                (r.value === null || r.value === "") && { color: colors.muted },
                r.onPress && { color: colors.primaryInk },
              ]}
              onPress={r.onPress}
            >
              {r.value === null || r.value === ""
                ? t("tourism.notGiven")
                : r.value}
            </Text>
            {r.badge ? <Pill label={r.badge} tone="amber" /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Small coloured state with its icon. */
export function IconPill({
  icon,
  hue,
  label,
}: {
  icon: IconName;
  hue: Hue | null;
  label: string;
}) {
  const c = hue
    ? { bg: hues[hue].soft, fg: hues[hue].ink }
    : { bg: colors.greySoft, fg: colors.muted };
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        alignSelf: "flex-start",
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: c.bg,
      }}
    >
      <Ionicons name={icon} size={13} color={c.fg} />
      <Text style={{ color: c.fg, fontSize: 12, fontWeight: "600" }}>
        {label}
      </Text>
    </View>
  );
}

export function TripStatusPill({ status }: { status: TourismStatus }) {
  const t = useT();
  return (
    <IconPill {...STATUS_LOOK[status]} label={t(`tourism.status.${status}`)} />
  );
}

/** Icon, name and what they are, with the state below the name. */
function Head({
  icon,
  hue,
  name,
  line,
  children,
}: {
  icon: IconName;
  hue: Hue;
  name: string;
  line: string;
  children?: ReactNode;
}) {
  const type = useType();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
      <IconTile icon={icon} tone={hue} size={38} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={type.strong}>{name}</Text>
        {line ? <Text style={type.small}>{line}</Text> : null}
        {children}
      </View>
    </View>
  );
}

export function ProviderHead({
  kind,
  name,
  city,
  children,
}: {
  kind: TourismProviderKind;
  name: string;
  city?: string | null;
  children?: ReactNode;
}) {
  const t = useT();
  const { icon, hue, label } = PROVIDER_LOOK[kind];
  return (
    <Head
      icon={icon}
      hue={hue}
      name={name}
      line={[t(label), city].filter(Boolean).join(" · ")}
    >
      {children}
    </Head>
  );
}

export function PartnerHead({
  type,
  name,
  city,
  children,
}: {
  type: TourismPartnerType;
  name: string | null;
  city?: string | null;
  children?: ReactNode;
}) {
  const t = useT();
  const kind = t(`tourism.partner.type.${type}`);
  return (
    <Head
      {...PARTNER_LOOK[type]}
      name={name ?? kind}
      line={[name ? kind : null, city].filter(Boolean).join(" · ")}
    >
      {children}
    </Head>
  );
}

const REQUEST_LOOK: Record<
  TourismRequestStatus,
  { icon: IconName; hue: Hue | null }
> = {
  AWAITING_APPROVAL: { hue: "amber", icon: "time-outline" },
  SENT: { hue: "sky", icon: "time-outline" },
  QUESTION: { hue: "peach", icon: "help-circle-outline" },
  OPTION: { hue: "lavender", icon: "cash-outline" },
  CHOSEN: { hue: "mint", icon: "checkmark-circle-outline" },
  NOT_CHOSEN: { hue: null, icon: "close-circle-outline" },
  REFUSED: { hue: null, icon: "ban-outline" },
  DECLINED: { hue: null, icon: "ban-outline" },
  WITHDRAWN: { hue: null, icon: "arrow-undo-outline" },
  CLOSED: { hue: null, icon: "close-circle-outline" },
};

export function RequestPill({
  status,
  label,
}: {
  status: TourismRequestStatus;
  label?: string;
}) {
  const t = useT();
  return (
    <IconPill
      {...REQUEST_LOOK[status]}
      label={label ?? t(`tourism.req.status.${status}`)}
    />
  );
}

const PROGRESS_LOOK: Record<
  TourismPartnerProgress,
  { icon: IconName; hue: Hue }
> = {
  CONFIRMED: { icon: "checkmark-circle-outline", hue: "teal" },
  IN_PROGRESS: { icon: "play-circle-outline", hue: "sky" },
  DONE: { icon: "checkmark-done-outline", hue: "mint" },
  CANNOT: { icon: "ban-outline", hue: "rose" },
};

/** What the partner says once chosen, or else where the request stands. */
export function PartnerPill({
  r,
  asPartner = false,
}: {
  r: Pick<TourismPartnerRequest, "status" | "progress"> & { visible?: boolean };
  asPartner?: boolean;
}) {
  const t = useT();
  if (r.status === "CHOSEN" && r.progress)
    return (
      <IconPill
        {...PROGRESS_LOOK[r.progress]}
        label={t(`tourism.partner.progress.${r.progress}`)}
      />
    );
  let label: MessageKey | undefined;
  if (["SENT", "QUESTION", "QUOTE"].includes(r.status) && r.visible === false)
    label = "tourism.req.status.over";
  else if (r.status === "QUOTE")
    label = asPartner
      ? "tourism.partner.quoteSent"
      : "tourism.partner.quoteReceived";
  else if (r.status === "QUESTION" && asPartner)
    label = "tourism.req.status.asked";
  return (
    <RequestPill
      status={r.status === "QUOTE" ? "OPTION" : r.status}
      label={label && t(label)}
    />
  );
}

const VISIT_TONE: Record<string, PillTone> = {
  CONFIRMED: "mint",
  COMPLETED: "mint",
  CHECKED_IN: "lavender",
  IN_CONSULTATION: "lavender",
  HELD: "amber",
  PENDING_CONFIRMATION: "amber",
  CANCELLED: "rose",
  NO_SHOW: "rose",
};

/** The booking's own status, as it is now. */
export function BookingPill({
  booking,
}: {
  booking: Pick<TourismBooking, "kind" | "status">;
}) {
  const t = useT();
  if (booking.kind === "lab")
    return (
      <Pill
        tone={LAB_STATUS_TONE[booking.status] ?? "grey"}
        label={t(LAB_STATUS_KEYS[booking.status] ?? "labs.stBooked")}
      />
    );
  return (
    <Pill
      tone={VISIT_TONE[booking.status] ?? "grey"}
      label={t(`tourism.req.visit.${booking.status}` as MessageKey)}
    />
  );
}

/** Exactly what the provider gets: the patient sees the same rows first. */
export function RequestText({ text }: { text: TourismRequestText }) {
  const t = useT();
  const dates = travelWindow(t, text.travelFrom, text.travelTo);
  const rows: FactRow[] = [];
  if (text.treatment)
    rows.push({
      icon: "medkit-outline",
      label: t("tourism.req.service"),
      value: text.treatment,
    });
  if (text.message)
    rows.push({
      icon: "chatbox-ellipses-outline",
      hue: "peach",
      label: t("tourism.req.message"),
      value: text.message,
    });
  if (dates)
    rows.push({
      icon: "calendar-outline",
      hue: "sky",
      label: t("tourism.dDates"),
      value: dates,
    });
  if (text.preferredLanguage)
    rows.push({
      icon: "language-outline",
      hue: "mint",
      label: t("tourism.dLanguage"),
      value: languageName(text.preferredLanguage),
    });
  rows.push({
    icon: "pricetag-outline",
    hue: "lavender",
    label: t("tourism.req.reference"),
    value: text.reference,
  });
  return <Facts rows={rows} />;
}

/** Exactly what the partner gets. */
export function PartnerText({
  text,
  skipService = false,
}: {
  text: TourismPartnerText;
  skipService?: boolean;
}) {
  const t = useT();
  const dates = travelWindow(t, text.dateFrom, text.dateTo);
  const rows: FactRow[] = [];
  if (!skipService)
    rows.push({
      ...PARTNER_LOOK[text.service],
      label: t("tourism.partner.service"),
      value: t(`tourism.partner.type.${text.service}`),
    });
  if (text.city)
    rows.push({
      icon: "location-outline",
      hue: "rose",
      label: t("tourism.dCity"),
      value: text.city,
    });
  if (dates)
    rows.push({
      icon: "calendar-outline",
      hue: "sky",
      label: t("tourism.dDates"),
      value: dates,
    });
  if (text.travellers)
    rows.push({
      icon: "people-outline",
      hue: "teal",
      label: t("tourism.dTravellers"),
      value: text.travellers,
    });
  if (text.language)
    rows.push({
      icon: "language-outline",
      hue: "mint",
      label: t("tourism.dLanguage"),
      value: languageName(text.language),
    });
  rows.push({
    icon: "pricetag-outline",
    hue: "lavender",
    label: t("tourism.req.reference"),
    value: text.reference,
  });
  if (text.message)
    rows.push({
      icon: "chatbox-ellipses-outline",
      hue: "peach",
      label: t("tourism.req.message"),
      value: text.message,
    });
  if (text.accessibilityNeeds)
    rows.push({
      icon: "accessibility-outline",
      hue: "amber",
      label: t("tourism.fNeeds"),
      value: text.accessibilityNeeds,
    });
  return <Facts rows={rows} />;
}

function Price({ label, children }: { label: string; children: string }) {
  const type = useType();
  return (
    <View>
      <Text style={type.small}>{label}</Text>
      <Text style={type.price}>{children}</Text>
    </View>
  );
}

export function OptionPrice({ option: o }: { option: TourismOption }) {
  const t = useT();
  return (
    <Price label={t("tourism.req.price")}>
      {o.minPaise === o.maxPaise
        ? rupees(o.minPaise)
        : `${rupees(o.minPaise)} - ${rupees(o.maxPaise)}`}
    </Price>
  );
}

/** Always the same rows in the same order, so that estimates compare. */
export function OptionFacts({ option: o }: { option: TourismOption }) {
  const t = useT();
  return (
    <Facts
      rows={[
        {
          icon: "medkit-outline",
          hue: "teal",
          label: t("tourism.req.service"),
          value: o.service,
        },
        {
          icon: "calendar-outline",
          hue: "sky",
          label: t("tourism.req.earliest"),
          value: day(o.earliestDate),
        },
        {
          icon: "bed-outline",
          hue: "lavender",
          label: t("tourism.req.stay"),
          value: o.stayDays,
        },
        {
          icon: "add-circle-outline",
          hue: "mint",
          label: t("tourism.req.included"),
          value: o.included,
        },
        {
          icon: "remove-circle-outline",
          hue: "rose",
          label: t("tourism.req.notIncluded"),
          value: o.notIncluded,
        },
        {
          icon: "create-outline",
          hue: "peach",
          label: t("tourism.req.note"),
          value: o.note,
        },
        {
          icon: "time-outline",
          hue: "amber",
          label: t("tourism.req.validUntil"),
          value: day(o.validUntil),
          badge: o.expired ? t("tourism.req.expired") : undefined,
        },
      ]}
    />
  );
}

export function QuotePrice({ quote }: { quote: TourismQuote }) {
  const t = useT();
  return (
    <Price label={t("tourism.partner.total")}>{rupees(quote.totalPaise)}</Price>
  );
}

export function QuoteFacts({ quote: q }: { quote: TourismQuote }) {
  const t = useT();
  return (
    <Facts
      rows={[
        {
          icon: "calendar-outline",
          hue: "sky",
          label: t("tourism.dDates"),
          value: travelWindow(t, q.dateFrom, q.dateTo),
        },
        {
          icon: "add-circle-outline",
          hue: "mint",
          label: t("tourism.req.included"),
          value: q.included,
        },
        {
          icon: "remove-circle-outline",
          hue: "rose",
          label: t("tourism.req.notIncluded"),
          value: q.notIncluded,
        },
        {
          icon: "receipt-outline",
          hue: "peach",
          label: t("tourism.partner.cancellation"),
          value: q.cancellation,
        },
        {
          icon: "time-outline",
          hue: "amber",
          label: t("tourism.req.validUntil"),
          value: day(q.validUntil),
          badge: q.expired ? t("tourism.req.expired") : undefined,
        },
      ]}
    />
  );
}

/** What the partner recorded after being chosen. */
export function ProgressFacts({
  r,
}: {
  r: {
    bookingReference: string | null;
    cannotReason: string | null;
    progressAt?: string | null;
  };
}) {
  const t = useT();
  const rows: FactRow[] = [];
  if (r.bookingReference)
    rows.push({
      icon: "pricetag-outline",
      hue: "teal",
      label: t("tourism.partner.bookingRef"),
      value: r.bookingReference,
    });
  if (r.cannotReason)
    rows.push({
      icon: "chatbox-ellipses-outline",
      hue: "rose",
      label: t("tourism.reason"),
      value: r.cannotReason,
    });
  if (!rows.length) return null;
  if (r.progressAt)
    rows.push({
      icon: "time-outline",
      hue: "sky",
      label: t("tourism.plan.date"),
      value: formatIstDate(r.progressAt),
    });
  return <Facts rows={rows} />;
}

/** Questions with their answers, and one still open. */
export function Questions({ questions }: { questions: TourismQuestion[] }) {
  const t = useT();
  const type = useType();
  if (!questions.length) return null;
  return (
    <Box filled>
      {questions.map((q) => (
        <View key={q.id} style={{ gap: 4 }}>
          <Line icon="help-circle-outline" hue="peach">
            {q.question}
          </Line>
          <Text
            style={[
              type.body,
              { paddingLeft: 26 },
              q.answer === null && { color: colors.muted },
            ]}
          >
            {t("tourism.req.answer")}: {q.answer ?? t("tourism.req.noAnswer")}
          </Text>
        </View>
      ))}
    </Box>
  );
}

/** Asks before something is taken back, refused or ended. */
export function ask(
  t: T,
  q: { title: string; body: string; yes: string; danger?: boolean },
): Promise<boolean> {
  // The browser build used for checks has no native dialog.
  if (Platform.OS === "web")
    return Promise.resolve(globalThis.confirm(`${q.title}\n\n${q.body}`));
  return new Promise((done) =>
    Alert.alert(
      q.title,
      q.body,
      [
        {
          text: t("tourism.keepIt"),
          style: "cancel",
          onPress: () => done(false),
        },
        {
          text: q.yes,
          style: q.danger ? "destructive" : "default",
          onPress: () => done(true),
        },
      ],
      { cancelable: true, onDismiss: () => done(false) },
    ),
  );
}

/**
 * One call to the server at a time. Consent and choices are sent now or not at
 * all: nothing here is kept to be sent later. After every call, also a failed
 * one, `reload` shows how things stand.
 */
export function useSend(
  reload: () => Promise<unknown>,
  keys?: Partial<Record<string, MessageKey>>,
) {
  const t = useT();
  const handle = useErrorHandler();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = useCallback(
    async (call: () => Promise<unknown>): Promise<boolean> => {
      setBusy(true);
      setError(null);
      let ok = false;
      try {
        await call();
        ok = true;
      } catch (err) {
        if (isUnauthorized(err)) handle(err, "");
        setError(tourismError(t, err, keys));
      }
      await reload().catch(() => null);
      setBusy(false);
      return ok;
    },
    [handle, keys, reload, t],
  );
  return { busy, error, send };
}

/** Who decides what, and what to do in an emergency. */
export function TripNotices() {
  const t = useT();
  return (
    <Box>
      <Line icon="medkit-outline" hue="teal">
        {t("tourism.careNotice")}
      </Line>
      <Line icon="shield-outline" hue="rose">
        {t("tourism.emergencyNotice")}
      </Line>
      <Buttons>
        <IconButton
          icon="call-outline"
          label={t("tourism.call112")}
          onPress={() => void Linking.openURL("tel:112")}
        />
      </Buttons>
    </Box>
  );
}
