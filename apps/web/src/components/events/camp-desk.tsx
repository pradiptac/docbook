"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardList,
  Footprints,
  Info,
  Phone,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { CampDeskView, DeskAttendee } from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { CampReadingTiles } from "./camp-reading";
import { Chip, KindTile } from "./event-bits";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "age", header: "Age", align: "right" },
  { id: "code", header: "Booking code" },
  { id: "phone", header: "Mobile" },
  { id: "kind", header: "Type" },
  { id: "came", header: "Checked in" },
  { id: "sessions", header: "Sessions attended", align: "right", hiddenByDefault: true },
  { id: "bp", header: "BP (mmHg)" },
  { id: "sugar", header: "Sugar (mg/dL)", align: "right" },
  { id: "bmi", header: "BMI", align: "right" },
  { id: "flags", header: "Follow-up" },
];

const SUGAR_CONTEXTS = [
  { key: "fasting", label: "Fasting" },
  { key: "after_meal", label: "After a meal" },
  { key: "random", label: "Any time" },
] as const;

const input =
  "h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40";
const label = "flex flex-col gap-1 text-sm font-medium text-foreground";

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers:
      body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  > & { message?: string };
  if (!res.ok)
    throw new Error(json.message || "Something went wrong. Please try again.");
  return json;
}

const noSubscribe = () => () => {};

type Note = { tone: "ok" | "info" | "error"; text: string } | null;

function NoteLine({ note }: { note: Note }) {
  if (!note) return null;
  const s =
    note.tone === "ok"
      ? "bg-hue-mint-soft text-foreground"
      : note.tone === "info"
        ? "bg-hue-sky-soft text-foreground"
        : "bg-hue-rose-soft text-hue-rose";
  const Icon =
    note.tone === "ok" ? CheckCircle2 : note.tone === "info" ? Info : X;
  return (
    <p
      role={note.tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-2 rounded-2xl px-3 py-2 text-sm", s)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      {note.text}
    </p>
  );
}

type BarcodeDetectorLike = {
  detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
};

function Scanner({
  onCode,
  onClose,
}: {
  onCode: (code: string) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(() =>
    "BarcodeDetector" in window
      ? null
      : "This browser cannot scan. Type the code instead.",
  );
  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike;
      }
    ).BarcodeDetector;
    if (!Detector) return;
    const detector = new Detector({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        stream = s;
        if (!video.current || stopped) return;
        video.current.srcObject = s;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const hits = await detector.detect(video.current);
            if (hits[0]?.rawValue) {
              onCode(hits[0].rawValue);
              return;
            }
          } catch {
            /* keep looking */
          }
          raf = requestAnimationFrame(() => void tick());
        };
        void tick();
      })
      .catch(() =>
        setError(
          "Camera not available. Allow camera access, or type the code.",
        ),
      );
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3">
      {error ? (
        <NoteLine note={{ tone: "info", text: error }} />
      ) : (
        <video
          ref={video}
          className="aspect-square w-full max-w-xs self-center rounded-xl bg-muted object-cover"
          muted
          playsInline
        />
      )}
      <button
        type="button"
        onClick={onClose}
        className="h-9 w-fit self-center rounded-xl px-4 text-sm font-medium hover:bg-muted"
      >
        Close camera
      </button>
    </div>
  );
}

function ReadingForm({
  apiBase,
  a,
  onSaved,
  onClose,
}: {
  apiBase: string;
  a: DeskAttendee;
  onSaved: (a: DeskAttendee) => void;
  onClose: () => void;
}) {
  const r = a.reading;
  const [v, setV] = useState({
    systolic: r?.systolic?.toString() ?? "",
    diastolic: r?.diastolic?.toString() ?? "",
    sugar: r?.sugar?.toString() ?? "",
    sugarContext: r?.sugarContext ?? "random",
    heightCm: r?.heightCm?.toString() ?? "",
    weightKg: r?.weightKg?.toString() ?? "",
    note: r?.note ?? "",
    consent: r?.consent ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof v, val: string | boolean) =>
    setV((x) => ({ ...x, [k]: val }));
  const bmi = useMemo(() => {
    const h = Number(v.heightCm);
    const w = Number(v.weightKg);
    return h >= 50 && w >= 2
      ? Math.round((w / (h / 100) ** 2) * 10) / 10
      : null;
  }, [v.heightCm, v.weightKg]);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const n = (x: string) => (x.trim() ? Number(x) : null);
      const res = await send(
        "PUT",
        `${apiBase}/readings/${encodeURIComponent(a.id)}`,
        {
          systolic: n(v.systolic),
          diastolic: n(v.diastolic),
          sugar: n(v.sugar),
          sugarContext: v.sugarContext,
          heightCm: n(v.heightCm),
          weightKg: n(v.weightKg),
          note: v.note,
          consent: a.hasAccount && v.consent,
        },
      );
      onSaved(res.attendee as DeskAttendee);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-brand/30 bg-card p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className={label}>
          BP upper
          <input
            inputMode="numeric"
            className={input}
            value={v.systolic}
            onChange={(e) => set("systolic", e.target.value)}
            placeholder="120"
          />
        </label>
        <label className={label}>
          BP lower
          <input
            inputMode="numeric"
            className={input}
            value={v.diastolic}
            onChange={(e) => set("diastolic", e.target.value)}
            placeholder="80"
          />
        </label>
        <label className={label}>
          Sugar (mg/dL)
          <input
            inputMode="numeric"
            className={input}
            value={v.sugar}
            onChange={(e) => set("sugar", e.target.value)}
            placeholder="110"
          />
        </label>
        <label className={label}>
          Sugar taken
          <select
            className={input}
            value={v.sugarContext}
            onChange={(e) => set("sugarContext", e.target.value)}
          >
            {SUGAR_CONTEXTS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Height (cm)
          <input
            inputMode="decimal"
            className={input}
            value={v.heightCm}
            onChange={(e) => set("heightCm", e.target.value)}
            placeholder="165"
          />
        </label>
        <label className={label}>
          Weight (kg)
          <input
            inputMode="decimal"
            className={input}
            value={v.weightKg}
            onChange={(e) => set("weightKg", e.target.value)}
            placeholder="62"
          />
        </label>
        <div className="col-span-2 flex items-center gap-2.5 self-end rounded-xl bg-hue-lavender-soft px-3 py-2 text-sm">
          <Activity className="size-4 text-hue-lavender" aria-hidden />
          BMI <span className="font-semibold tabular-nums">{bmi ?? "–"}</span>
        </div>
        <label className={cn(label, "col-span-2 sm:col-span-4")}>
          Note{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
          <input
            className={input}
            maxLength={300}
            value={v.note}
            onChange={(e) => set("note", e.target.value)}
            placeholder="Advised to recheck BP in a week"
          />
        </label>
      </div>
      {a.hasAccount ? (
        <label className="flex items-start gap-2.5 rounded-2xl bg-hue-teal-soft px-3 py-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-[var(--color-brand)]"
            checked={v.consent}
            onChange={(e) => set("consent", e.target.checked)}
          />
          <span>
            <span className="font-medium">
              {a.name} agrees to save these readings to their DoctorX health
              record.
            </span>{" "}
            <span className="text-muted-foreground">
              Ask them first. Without this, the readings stay with this camp.
            </span>
          </span>
        </label>
      ) : (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          No DoctorX account, so the readings stay with this camp.
        </p>
      )}
      {error ? <NoteLine note={{ tone: "error", text: error }} /> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="uv-btn-primary h-10 rounded-xl px-5 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save readings"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-10 rounded-xl px-4 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function AttendeeRow({
  a,
  desk,
  apiBase,
  open,
  onToggle,
  onCheckIn,
  onSaved,
}: {
  a: DeskAttendee;
  desk: CampDeskView;
  apiBase: string;
  open: boolean;
  onToggle: () => void;
  onCheckIn: () => void;
  onSaved: (a: DeskAttendee) => void;
}) {
  const came = desk.today ? a.checkedInToday : a.checkedIn;
  return (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            came ? HUE_TILE.mint : HUE_TILE.sky,
          )}
        >
          {came ? (
            <UserCheck className="size-4" aria-hidden />
          ) : (
            <Users className="size-4" aria-hidden />
          )}
        </span>
        <div className="flex min-w-[9rem] flex-1 flex-col">
          <span className="break-words font-medium text-foreground">
            {a.name}
            {a.age != null ? (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {a.age} yrs
              </span>
            ) : null}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="font-mono">{a.code}</span>
            {a.phone ? (
              <a
                href={`tel:${a.phone}`}
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                <Phone className="size-3 text-hue-teal" aria-hidden />
                {a.phone}
              </a>
            ) : null}
            {desk.event.sessionCount > 1 && a.attended ? (
              <span>
                Came to {a.attended} of {desk.event.sessionCount}
              </span>
            ) : null}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {a.walkIn ? <Chip hue="peach">Walk-in</Chip> : null}
          {a.status === "waitlist" ? <Chip hue="amber">Waitlist</Chip> : null}
          {a.reading?.flags.length ? <Chip hue="amber">Follow-up</Chip> : null}
          {a.reading?.savedToRecord ? (
            <Chip hue="teal">
              <ShieldCheck className="size-3.5" aria-hidden />
              In record
            </Chip>
          ) : null}
          {came ? (
            <Chip hue="mint">
              <CheckCircle2 className="size-3.5" aria-hidden />
              {desk.today ? "Here" : "Came"}
            </Chip>
          ) : desk.canCheckIn ? (
            <button
              type="button"
              onClick={onCheckIn}
              className="h-8 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"
            >
              Check in
            </button>
          ) : null}
          {desk.readingsOpen && a.checkedIn ? (
            <button
              type="button"
              aria-expanded={open}
              onClick={onToggle}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hue-sky-soft px-3 text-xs font-semibold text-hue-sky hover:opacity-90"
            >
              <Stethoscope className="size-3.5" aria-hidden />
              {a.reading ? "Edit readings" : "Readings"}
            </button>
          ) : null}
        </div>
      </div>
      {a.reading && !open ? <CampReadingTiles r={a.reading} compact /> : null}
      {open ? (
        <ReadingForm
          apiBase={apiBase}
          a={a}
          onSaved={onSaved}
          onClose={onToggle}
        />
      ) : null}
        </div>
  );
}

/** Plan K2: the camp desk on the day: check-in, walk-ins and readings. */
export function CampDesk({
  apiBase,
  backHref,
  initial,
}: {
  apiBase: string;
  backHref: string;
  initial: CampDeskView;
}) {
  const [desk, setDesk] = useState(initial);
  const [code, setCode] = useState("");
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const canScan = useSyncExternalStore(
    noSubscribe,
    () =>
      "BarcodeDetector" in window &&
      Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );
  const [open, setOpen] = useState<string | null>(null);
  const [walkIn, setWalkIn] = useState(false);
  const [w, setW] = useState({ name: "", phone: "", age: "" });

  const refresh = useCallback(async () => {
    const r = await send("GET", `${apiBase}/desk`);
    setDesk(r as unknown as CampDeskView);
  }, [apiBase]);

  const checkIn = useCallback(
    async (body: { code?: string; signupId?: string }) => {
      setBusy(true);
      setNote(null);
      try {
        const r = await send("POST", `${apiBase}/check-in`, body);
        const a = r.attendee as DeskAttendee;
        setNote(
          r.already
            ? { tone: "info", text: `${a.name} is already checked in.` }
            : { tone: "ok", text: `Checked in: ${a.name}.` },
        );
        setCode("");
        setOpen(a.id);
        await refresh();
      } catch (e) {
        setNote({ tone: "error", text: (e as Error).message });
      } finally {
        setBusy(false);
      }
    },
    [apiBase, refresh],
  );

  const onScan = useCallback(
    (raw: string) => {
      setScanning(false);
      void checkIn({ code: raw });
    },
    [checkIn],
  );

  const addWalkIn = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await send("POST", `${apiBase}/walk-ins`, {
        name: w.name,
        phone: w.phone,
        age: w.age ? Number(w.age) : null,
      });
      const a = r.attendee as DeskAttendee;
      setNote({ tone: "ok", text: `Added ${a.name} as a walk-in.` });
      setW({ name: "", phone: "", age: "" });
      setWalkIn(false);
      setOpen(a.id);
      await refresh();
    } catch (e) {
      setNote({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };


  const stats = [
    {
      label: "Booked",
      value: desk.stats.booked,
      icon: ClipboardList,
      hue: "teal" as const,
    },
    {
      label: desk.today ? "Here today" : "Came",
      value: desk.stats.checkedIn,
      icon: UserCheck,
      hue: "mint" as const,
    },
    {
      label: "Walk-ins",
      value: desk.stats.walkIns,
      icon: Footprints,
      hue: "peach" as const,
    },
    {
      label: "Readings",
      value: desk.stats.readings,
      icon: Stethoscope,
      hue: "sky" as const,
    },
    {
      label: "Follow-up",
      value: desk.stats.followUp,
      icon: Activity,
      hue: "amber" as const,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All events
      </Link>
      <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
        <KindTile kind={desk.event.kind} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="font-heading text-lg font-semibold leading-snug">
            {desk.event.title}
          </h2>
          <p className="text-sm text-foreground/80">{desk.event.whenLabel}</p>
          <p className="text-sm text-muted-foreground">{desk.event.venue}</p>
          {desk.today ? (
            <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-hue-mint-soft px-2.5 py-0.5 text-xs font-medium text-hue-mint">
              <CalendarClock className="size-3.5" aria-hidden />
              Today
              {desk.event.sessionCount > 1
                ? `: session ${desk.today.index} of ${desk.event.sessionCount}`
                : ""}{" "}
              · {desk.today.label}
            </span>
          ) : null}
        </div>
      </div>
      {desk.note ? <NoteLine note={{ tone: "info", text: desk.note }} /> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stats.map((s) => (
          <div
            key={s.label}
            className={cn(
              "flex items-center gap-2.5 rounded-2xl px-3 py-2.5",
              HUE_TILE[s.hue],
            )}
          >
            <s.icon className="size-5 shrink-0" aria-hidden />
            <div className="flex min-w-0 flex-col">
              <span className="text-lg font-semibold tabular-nums leading-tight">
                {s.value}
              </span>
              <span className="truncate text-xs">{s.label}</span>
            </div>
          </div>
        ))}
      </div>

      {desk.canCheckIn ? (
        <section
          aria-label="Check in"
          className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4"
        >
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) void checkIn({ code });
            }}
          >
            <label className="sr-only" htmlFor="desk-code">
              Booking code
            </label>
            <input
              id="desk-code"
              className={cn(
                input,
                "min-w-40 flex-1 font-mono uppercase tracking-widest",
              )}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Booking code"
              autoComplete="off"
              maxLength={40}
            />
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
            >
              <UserCheck className="size-4" aria-hidden />
              Check in
            </button>
            {canScan ? (
              <button
                type="button"
                onClick={() => setScanning((s) => !s)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
              >
                <Camera className="size-4 text-hue-teal" aria-hidden />
                Scan QR
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setWalkIn((x) => !x)}
              aria-expanded={walkIn}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
            >
              <UserPlus className="size-4 text-hue-peach" aria-hidden />
              Add a walk-in
            </button>
          </form>
          {scanning ? (
            <Scanner onCode={onScan} onClose={() => setScanning(false)} />
          ) : null}
          {walkIn ? (
            <form
              className="grid gap-3 rounded-2xl bg-hue-peach-soft/60 p-3 sm:grid-cols-[2fr_1.5fr_1fr_auto]"
              onSubmit={(e) => {
                e.preventDefault();
                void addWalkIn();
              }}
            >
              <label className={label}>
                Name
                <input
                  className={input}
                  value={w.name}
                  maxLength={80}
                  onChange={(e) => setW({ ...w, name: e.target.value })}
                />
              </label>
              <label className={label}>
                Mobile{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
                <input
                  inputMode="tel"
                  className={input}
                  value={w.phone}
                  maxLength={14}
                  onChange={(e) => setW({ ...w, phone: e.target.value })}
                />
              </label>
              <label className={label}>
                Age{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
                <input
                  inputMode="numeric"
                  className={input}
                  value={w.age}
                  maxLength={3}
                  onChange={(e) => setW({ ...w, age: e.target.value })}
                />
              </label>
              <button
                type="submit"
                disabled={busy || w.name.trim().length < 2}
                className="uv-btn-primary h-10 self-end rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
              >
                Add
              </button>
            </form>
          ) : null}
        </section>
      ) : null}
      <NoteLine note={note} />

      <section aria-labelledby="people" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="people" className="font-heading text-lg font-semibold">
            People
          </h2>
        </div>
        <DataList
          listId="camp-desk-people"
          label="People"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-2"
          empty={
            <p className="rounded-2xl border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
              No one has booked yet.
            </p>
          }
          rows={desk.attendees.map((a) => ({
            id: a.id,
            cells: {
              name: { v: a.name },
              age: { v: a.age },
              code: { v: a.code },
              phone: { v: a.phone },
              kind: { v: a.walkIn ? "Walk-in" : "Booked" },
              came: { v: (desk.today ? a.checkedInToday : a.checkedIn) ? "Here" : "Not here yet" },
              sessions: { v: a.attended },
              bp: {
                v: a.reading?.systolic != null ? `${a.reading.systolic}/${a.reading.diastolic}` : null,
                sort: a.reading?.systolic,
              },
              sugar: { v: a.reading?.sugar },
              bmi: { v: a.reading?.bmi },
              flags: { v: a.reading?.flags.map((x) => x.label).join(", ") || null },
            },
            card: (
              <AttendeeRow
                a={a}
                desk={desk}
                apiBase={apiBase}
                open={open === a.id && desk.readingsOpen && a.checkedIn}
                onToggle={() => setOpen((x) => (x === a.id ? null : a.id))}
                onCheckIn={() => void checkIn({ signupId: a.id })}
                onSaved={(n) => {
                  setDesk((x) => ({
                    ...x,
                    attendees: x.attendees.map((y) => (y.id === n.id ? n : y)),
                  }));
                  setOpen(null);
                  setNote({
                    tone: "ok",
                    text: `Saved readings for ${n.name}.`,
                  });
                  void refresh();
                }}
              />
            ),
          }))}
        />
      </section>
    </div>
  );
}
