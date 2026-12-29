"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { SAMPLE_KEYS, rupees, turnaround } from "@/components/labs/lab-ui";
import { CHECKUP_AUDIENCE_META, checkupAudience } from "@/lib/checkup-audiences";
import { HUE_TILE } from "@/lib/hues";
import { DataList } from "@/components/ui/data-list/data-list";

type Portal = {
  lab: {
    id: string;
    name: string;
    slug: string;
    role: string;
    collectionPincodes: string[];
    collectionFeePaise: number;
    noticeHours: number;
  };
  tests: {
    id: string;
    slug: string;
    kind: "TEST" | "PACKAGE";
    name: string;
    description: string | null;
    includes: string[];
    pricePaise: number;
    preparation: string | null;
    turnaroundHours: number;
    sampleType: string;
    homeCollection: boolean;
    concernIds: string[];
    audience: string | null;
    reviewIncluded: boolean;
    isActive: boolean;
    sortOrder: number;
  }[];
  windows: {
    id?: string;
    mode: "HOME" | "LAB_VISIT";
    weekday: number;
    startMin: number;
    endMin: number;
    capacity: number;
    isActive: boolean;
  }[];
  concerns: { id: string; name: string }[];
};
type Test = Portal["tests"][number];
type Win = Portal["windows"][number];

const TURNAROUND = [6, 12, 24, 48, 72, 96, 120, 168, 240];
const NOTICE = [0, 1, 2, 4, 6, 12, 24, 48];
const TIMES = Array.from({ length: 48 }, (_, i) => i * 30);
const WEEKDAY_KEYS: MessageKey[] = [
  "labs.wdSun",
  "labs.wdMon",
  "labs.wdTue",
  "labs.wdWed",
  "labs.wdThu",
  "labs.wdFri",
  "labs.wdSat",
];

function timeLabel(min: number, locale: string) {
  const d = new Date(Date.UTC(2026, 0, 1, Math.floor(min / 60), min % 60));
  return d.toLocaleTimeString(locale === "en" ? "en-IN" : `${locale}-IN`, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

async function send<T>(
  url: string,
  method: string,
  body: unknown,
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as
    (T & { message?: string }) | null;
  if (!res?.ok || !data) return { ok: false, message: data?.message ?? "" };
  return { ok: true, data };
}

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p
      role="status"
      className={`inline-flex items-center gap-1.5 text-sm ${msg.ok ? "text-brand" : "text-destructive"}`}
    >
      {msg.ok ? <Check className="size-4" aria-hidden /> : null}
      {msg.text}
    </p>
  );
}

function SettingsForm({
  lab,
  onSaved,
}: {
  lab: Portal["lab"];
  onSaved: (l: Portal["lab"]) => void;
}) {
  const t = useT();
  const [pins, setPins] = useState(lab.collectionPincodes.join(", "));
  const [fee, setFee] = useState(String(lab.collectionFeePaise / 100));
  const [notice, setNotice] = useState(lab.noticeHours);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="uv-panel flex flex-col gap-3 p-4"
      aria-labelledby="lab-settings"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const list = pins
          .split(/[\s,;]+/)
          .map((p) => p.trim())
          .filter(Boolean);
        const r = await send<Portal>("/api/v1/clinics/me/lab/settings", "PUT", {
          collectionPincodes: list,
          collectionFeePaise: Math.round((Number(fee) || 0) * 100),
          noticeHours: notice,
        });
        setBusy(false);
        if (!r.ok)
          return setMsg({ ok: false, text: r.message || t("labs.errGeneric") });
        setMsg({ ok: true, text: t("labs.saved") });
        onSaved(r.data.lab);
        setPins(r.data.lab.collectionPincodes.join(", "));
      }}
    >
      <h2 id="lab-settings" className="text-base font-semibold">
        {t("labs.homeSettings")}
      </h2>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("labs.pincodesLabel")}</span>
        <textarea
          value={pins}
          onChange={(e) => setPins(e.target.value)}
          rows={3}
          className="uv-input py-2 font-mono text-sm"
          placeholder="411001, 411004"
        />
        <span className="text-xs text-muted-foreground">
          {t("labs.pincodesHint")}
        </span>
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("labs.feeLabel")}</span>
          <input
            value={fee}
            onChange={(e) => setFee(e.target.value.replace(/[^\d.]/g, ""))}
            inputMode="decimal"
            className="uv-input h-10 w-36 tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("labs.noticeLabel")}</span>
          <select
            value={notice}
            onChange={(e) => setNotice(Number(e.target.value))}
            className="uv-input h-10 w-44"
          >
            {NOTICE.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? t("labs.noticeNone") : t("labs.noticeHours", { n })}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="uv-btn-primary h-10 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          {t("labs.save")}
        </button>
        <Status msg={msg} />
      </div>
    </form>
  );
}

/** Active windows in a steady order: mode, weekday, start time. */
function sortWindows(list: Win[]): Win[] {
  return list
    .filter((w) => w.isActive)
    .sort(
      (a, b) =>
        (a.mode === b.mode ? 0 : a.mode === "HOME" ? -1 : 1) ||
        a.weekday - b.weekday ||
        a.startMin - b.startMin,
    );
}

const WIN_GRID =
  "sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem_2.25rem] sm:items-center";

function WindowsForm({ initial }: { initial: Win[] }) {
  const t = useT();
  const { locale } = useLocale();
  const [rows, setRows] = useState<Win[]>(() => sortWindows(initial));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const patch = (i: number, p: Partial<Win>) => {
    setRows((r) => r.map((w, j) => (j === i ? { ...w, ...p } : w)));
    setMsg(null);
  };
  return (
    <form
      className="uv-panel flex flex-col gap-3 p-4"
      aria-labelledby="lab-windows"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await send<Portal>("/api/v1/clinics/me/lab/windows", "PUT", {
          windows: rows.map(
            ({ mode, weekday, startMin, endMin, capacity, isActive }) => ({
              mode,
              weekday,
              startMin,
              endMin,
              capacity,
              isActive,
            }),
          ),
        });
        setBusy(false);
        if (!r.ok)
          return setMsg({ ok: false, text: r.message || t("labs.errGeneric") });
        setRows(sortWindows(r.data.windows));
        setMsg({ ok: true, text: t("labs.saved") });
      }}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="lab-windows" className="text-base font-semibold">
          {t("labs.windowsTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("labs.windowsHint")}</p>
      </div>
      {rows.length ? (
        <div className="flex flex-col gap-1.5">
          <div
            aria-hidden
            className={`hidden gap-2 px-2.5 text-xs font-medium text-muted-foreground ${WIN_GRID}`}
          >
            <span>{t("labs.winMode")}</span>
            <span>{t("labs.winDay")}</span>
            <span>{t("labs.wellFrom")}</span>
            <span>{t("labs.wellTo")}</span>
            <span>{t("labs.winCapacity")}</span>
            <span />
          </div>
          <ul className="flex flex-col gap-1.5">
            {rows.map((w, i) => (
              <li
                key={i}
                className={`flex flex-wrap items-end gap-2 rounded-xl border border-border/70 p-2 sm:gap-2 ${WIN_GRID}`}
              >
                <label className="flex min-w-0 flex-col gap-1 text-xs">
                  <span className="text-muted-foreground sm:sr-only">
                    {t("labs.winMode")}
                  </span>
                  <select
                    value={w.mode}
                    onChange={(e) =>
                      patch(i, { mode: e.target.value as Win["mode"] })
                    }
                    className="uv-input h-9 text-sm sm:w-full"
                  >
                    <option value="HOME">{t("labs.modeHome")}</option>
                    <option value="LAB_VISIT">{t("labs.modeVisit")}</option>
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs">
                  <span className="text-muted-foreground sm:sr-only">
                    {t("labs.winDay")}
                  </span>
                  <select
                    value={w.weekday}
                    onChange={(e) =>
                      patch(i, { weekday: Number(e.target.value) })
                    }
                    className="uv-input h-9 text-sm sm:w-full"
                  >
                    {WEEKDAY_KEYS.map((k, d) => (
                      <option key={k} value={d}>
                        {t(k)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs">
                  <span className="text-muted-foreground sm:sr-only">
                    {t("labs.wellFrom")}
                  </span>
                  <select
                    value={w.startMin}
                    onChange={(e) =>
                      patch(i, { startMin: Number(e.target.value) })
                    }
                    className="uv-input h-9 text-sm sm:w-full"
                  >
                    {TIMES.map((m) => (
                      <option key={m} value={m}>
                        {timeLabel(m, locale)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs">
                  <span className="text-muted-foreground sm:sr-only">
                    {t("labs.wellTo")}
                  </span>
                  <select
                    value={w.endMin}
                    onChange={(e) =>
                      patch(i, { endMin: Number(e.target.value) })
                    }
                    className="uv-input h-9 text-sm sm:w-full"
                  >
                    {TIMES.slice(1).map((m) => (
                      <option key={m} value={m}>
                        {timeLabel(m, locale)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs">
                  <span className="text-muted-foreground sm:sr-only">
                    {t("labs.winCapacity")}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={w.capacity}
                    onChange={(e) =>
                      patch(i, {
                        capacity: Math.max(
                          1,
                          Math.min(200, Number(e.target.value) || 1),
                        ),
                      })
                    }
                    className="uv-input h-9 w-20 text-sm tabular-nums sm:w-full"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
                  className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                  aria-label={t("labs.winRemove")}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("labs.windowsNone")}</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() =>
            setRows((r) => [
              ...r,
              {
                mode: "HOME",
                weekday: 1,
                startMin: 7 * 60,
                endMin: 10 * 60,
                capacity: 4,
                isActive: true,
              },
            ])
          }
          className="uv-btn-secondary h-10"
        >
          <Plus className="size-4" aria-hidden />
          {t("labs.winAdd")}
        </button>
        <button
          type="submit"
          disabled={busy}
          className="uv-btn-primary h-10 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          {t("labs.save")}
        </button>
        <Status msg={msg} />
      </div>
    </form>
  );
}

const BLANK: Omit<Test, "id" | "slug"> = {
  kind: "TEST",
  name: "",
  description: null,
  includes: [],
  pricePaise: 0,
  preparation: null,
  turnaroundHours: 24,
  sampleType: "blood",
  homeCollection: true,
  concernIds: [],
  audience: null,
  reviewIncluded: false,
  isActive: true,
  sortOrder: 0,
};

function TestEditor({
  test,
  concerns,
  onSaved,
  onClose,
}: {
  test: Test | null;
  concerns: Portal["concerns"];
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const base = test ?? { ...BLANK, id: "", slug: "" };
  const [f, setF] = useState({
    ...base,
    price: base.pricePaise ? String(base.pricePaise / 100) : "",
    includesText: base.includes.join("\n"),
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  return (
    <form
      className="uv-panel flex flex-col gap-3 border-brand/40 p-4"
      aria-labelledby="test-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const body = {
          kind: f.kind,
          name: f.name,
          description: f.description,
          includes: f.includesText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          pricePaise: Math.round((Number(f.price) || 0) * 100),
          preparation: f.preparation,
          turnaroundHours: f.turnaroundHours,
          sampleType: f.sampleType,
          homeCollection: f.homeCollection,
          concernIds: f.concernIds,
          audience: f.kind === "PACKAGE" ? f.audience : null,
          reviewIncluded: f.kind === "PACKAGE" && f.reviewIncluded,
          isActive: f.isActive,
          sortOrder: f.sortOrder,
        };
        const r = test
          ? await send<{ id: string }>(
              `/api/v1/clinics/me/lab/tests/${test.id}`,
              "PUT",
              body,
            )
          : await send<{ id: string }>(
              "/api/v1/clinics/me/lab/tests",
              "POST",
              body,
            );
        setBusy(false);
        if (!r.ok)
          return setMsg({ ok: false, text: r.message || t("labs.errGeneric") });
        onSaved();
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="test-editor" className="text-base font-semibold">
          {test ? t("labs.editTest", { name: test.name }) : t("labs.addTest")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex size-8 items-center justify-center rounded-full hover:bg-muted"
          aria-label={t("labs.close")}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("labs.fName")}</span>
          <input
            required
            value={f.name}
            onChange={(e) => set({ name: e.target.value })}
            maxLength={120}
            className="uv-input h-10"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("labs.fKind")}</span>
            <select
              value={f.kind}
              onChange={(e) => set({ kind: e.target.value as Test["kind"] })}
              className="uv-input h-10"
            >
              <option value="TEST">{t("labs.kindTest")}</option>
              <option value="PACKAGE">{t("labs.package")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("labs.fPrice")}</span>
            <input
              required
              value={f.price}
              onChange={(e) =>
                set({ price: e.target.value.replace(/[^\d.]/g, "") })
              }
              inputMode="decimal"
              className="uv-input h-10 tabular-nums"
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("labs.sample")}</span>
          <select
            value={f.sampleType}
            onChange={(e) => set({ sampleType: e.target.value })}
            className="uv-input h-10"
          >
            {Object.entries(SAMPLE_KEYS).map(([v, k]) => (
              <option key={v} value={v}>
                {t(k)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("labs.turnaround")}</span>
          <select
            value={f.turnaroundHours}
            onChange={(e) => set({ turnaroundHours: Number(e.target.value) })}
            className="uv-input h-10"
          >
            {[...new Set([...TURNAROUND, f.turnaroundHours])]
              .sort((a, b) => a - b)
              .map((h) => (
                <option key={h} value={h}>
                  {turnaround(t, h)}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">{t("labs.preparation")}</span>
          <input
            value={f.preparation ?? ""}
            onChange={(e) => set({ preparation: e.target.value || null })}
            maxLength={400}
            placeholder={t("labs.fPrepHint")}
            className="uv-input h-10"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">{t("labs.fDescription")}</span>
          <textarea
            value={f.description ?? ""}
            onChange={(e) => set({ description: e.target.value || null })}
            maxLength={600}
            rows={2}
            className="uv-input py-2"
          />
        </label>
        {f.kind === "PACKAGE" ? (
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">{t("labs.fIncludes")}</span>
            <textarea
              value={f.includesText}
              onChange={(e) => set({ includesText: e.target.value })}
              rows={4}
              className="uv-input py-2"
            />
          </label>
        ) : null}
        {f.kind === "PACKAGE" ? (
          <>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Who it&apos;s for</span>
              <select
                value={f.audience ?? ""}
                onChange={(e) => set({ audience: e.target.value || null })}
                className="uv-input h-10"
              >
                <option value="">Not set (shown under full body checkups)</option>
                {CHECKUP_AUDIENCE_META.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={f.reviewIncluded}
                onChange={(e) => set({ reviewIncluded: e.target.checked })}
                className="size-4 accent-brand"
              />
              Our doctor reviews the results with the patient (we arrange it)
            </label>
          </>
        ) : null}
      </div>
      {concerns.length ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium">{t("labs.fConcerns")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {concerns.map((c) => {
              const on = f.concernIds.includes(c.id);
              return (
                <label
                  key={c.id}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm ${on ? "border-brand bg-brand-soft text-brand-ink" : "border-border"}`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={on}
                    onChange={() =>
                      set({
                        concernIds: on
                          ? f.concernIds.filter((x) => x !== c.id)
                          : [...f.concernIds, c.id].slice(0, 20),
                      })
                    }
                  />
                  {on ? <Check className="size-3.5" aria-hidden /> : null}
                  {c.name}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={f.homeCollection}
            onChange={(e) => set({ homeCollection: e.target.checked })}
            className="size-4 accent-brand"
          />
          {t("labs.fHome")}
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={f.isActive}
            onChange={(e) => set({ isActive: e.target.checked })}
            className="size-4 accent-brand"
          />
          {t("labs.fActive")}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="uv-btn-primary h-10 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          {t("labs.save")}
        </button>
        <Status msg={msg} />
      </div>
    </form>
  );
}

export function CatalogueClient({ initial }: { initial: Portal }) {
  const t = useT();
  const [data, setData] = useState(initial);
  const [editing, setEditing] = useState<Test | "new" | null>(null);
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("labs.testsHeading")}</h2>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="uv-btn-primary h-10"
          >
            <Plus className="size-4" aria-hidden />
            {t("labs.addTest")}
          </button>
        </div>
        {editing ? (
          <TestEditor
            key={editing === "new" ? "new" : editing.id}
            test={editing === "new" ? null : editing}
            concerns={data.concerns}
            onClose={() => setEditing(null)}
            onSaved={async () => {
              const res = await fetch("/api/v1/clinics/me/lab", {
                cache: "no-store",
              }).catch(() => null);
              if (res?.ok) setData((await res.json()) as Portal);
              setEditing(null);
            }}
          />
        ) : null}
        {data.tests.length ? (
          <DataList
            listId="clinic-lab-catalogue"
            label={t("labs.testsHeading")}
            columns={[
              { id: "name", header: t("labs.fName") },
              { id: "kind", header: t("labs.fKind") },
              { id: "sample", header: t("labs.sample") },
              { id: "turn", header: t("labs.turnaround") },
              { id: "home", header: t("labs.homeCollection") },
              { id: "price", header: t("labs.price") + " (₹)", align: "right" },
              { id: "status", header: t("table.colStatus") },
              { id: "actions", header: t("tourism.edit"), actions: true },
            ]}
            cardsClassName="flex flex-col gap-2"
            rows={data.tests.map((x) => ({
              id: x.id,
              cells: {
                name: { v: x.name },
                kind: { v: x.kind === "PACKAGE" ? t("labs.package") : t("labs.kindTest") },
                sample: { v: t(SAMPLE_KEYS[x.sampleType] ?? "labs.sampleOther") },
                turn: { v: turnaround(t, x.turnaroundHours), sort: x.turnaroundHours },
                home: { v: x.homeCollection ? t("labs.homeCollection") : t("labs.labOnly") },
                price: { v: x.pricePaise / 100, node: rupees(x.pricePaise) },
                status: { v: x.isActive ? t("labs.fActive") : t("labs.off") },
                actions: {
                  v: null,
                  node: (
                    <button
                      type="button"
                      onClick={() => setEditing(x)}
                      className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted"
                      aria-label={t("labs.editTest", { name: x.name })}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </button>
                  ),
                },
              },
              card: (
                <div
                  className={`flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 ${x.isActive ? "" : "opacity-60"}`}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {x.isActive ? (
                        <Link href={`/lab-tests/${x.slug}`} className="font-medium hover:text-brand">
                          {x.name}
                        </Link>
                      ) : (
                        <span className="font-medium">{x.name}</span>
                      )}
                      {x.kind === "PACKAGE" ? (
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink">
                          {t("labs.package")}
                        </span>
                      ) : null}
                      {x.kind === "PACKAGE" && checkupAudience(x.audience) ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${HUE_TILE[checkupAudience(x.audience)!.hue]}`}
                        >
                          {checkupAudience(x.audience)!.label}
                        </span>
                      ) : null}
                      {x.kind === "PACKAGE" && x.reviewIncluded ? (
                        <span className="rounded-full bg-hue-mint-soft px-2 py-0.5 text-[11px] font-semibold text-hue-mint">
                          Doctor review
                        </span>
                      ) : null}
                      {!x.isActive ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{t("labs.off")}</span> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t(SAMPLE_KEYS[x.sampleType] ?? "labs.sampleOther")} · {turnaround(t, x.turnaroundHours)} ·{" "}
                      {x.homeCollection ? t("labs.homeCollection") : t("labs.labOnly")}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{rupees(x.pricePaise)}</span>
                  <button
                    type="button"
                    onClick={() => setEditing(x)}
                    className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted"
                    aria-label={t("labs.editTest", { name: x.name })}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </button>
                </div>
              ),
            }))}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            {t("labs.noTestsYet")}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <SettingsForm
          lab={data.lab}
          onSaved={(lab) => setData((d) => ({ ...d, lab }))}
        />
      </div>
      <div className="xl:col-span-2">
        <WindowsForm initial={data.windows} />
      </div>
    </div>
  );
}
