"use client";

import { useState } from "react";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2, X } from "lucide-react";

type Data = {
  canEdit: boolean;
  weekStart: string;
  prevWeek: string;
  nextWeek: string;
  today: string;
  days: string[];
  staff: { userId: string; name: string; role: string }[];
  branches: { id: string; name: string }[];
  counters: { id: string; name: string; branchId: string | null }[];
  shifts: {
    id: string;
    userId: string;
    date: string;
    startMin: number;
    endMin: number;
    branchId: string | null;
    counterId: string | null;
    note: string | null;
  }[];
};

const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMin = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const nice = (m: number) =>
  new Date(Date.UTC(2020, 0, 1, Math.floor(m / 60), m % 60)).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: m % 60 ? "2-digit" : undefined,
    timeZone: "UTC",
  });
const dayHead = (d: string) => {
  const x = new Date(`${d}T00:00:00Z`);
  return {
    dow: x.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }),
    date: x.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }),
  };
};

type Draft = {
  id: string | null;
  staffUserId: string;
  date: string;
  start: string;
  end: string;
  branchId: string;
  counterId: string;
  note: string;
};

export function RosterClient({ data }: { data: Data }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const dialogRef = useDialogKeys(draft !== null, () => setDraft(null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const branchName = (id: string | null) => data.branches.find((b) => b.id === id)?.name;
  const counterName = (id: string | null) => data.counters.find((c) => c.id === id)?.name;

  function openNew(userId: string, date: string) {
    if (!data.canEdit) return;
    setError(null);
    setDraft({
      id: null,
      staffUserId: userId,
      date,
      start: "09:00",
      end: "17:00",
      branchId: data.branches.length === 1 ? data.branches[0]!.id : "",
      counterId: "",
      note: "",
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/clinics/me/roster", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: draft.id,
        staffUserId: draft.staffUserId,
        date: draft.date,
        startMin: toMin(draft.start),
        endMin: toMin(draft.end),
        branchId: draft.branchId || null,
        counterId: draft.counterId || null,
        note: draft.note || null,
      }),
    }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      setError(out.message ?? "Could not save the shift.");
      return;
    }
    setDraft(null);
    router.refresh();
  }

  async function remove(id: string) {
    setBusy(true);
    await fetch(`/api/v1/clinics/me/roster/${id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    setDraft(null);
    router.refresh();
  }

  async function copyWeek() {
    setBusy(true);
    const res = await fetch("/api/v1/clinics/me/roster/copy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ weekStart: data.weekStart }),
    }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    setNotice(res?.ok ? `Copied ${out.copied} shift${out.copied === 1 ? "" : "s"} from last week.` : (out.message ?? "Could not copy."));
    router.refresh();
  }

  const counters = data.counters.filter((c) => !draft?.branchId || !c.branchId || c.branchId === draft.branchId);
  const hours = (userId: string) =>
    data.shifts.filter((s) => s.userId === userId).reduce((sum, s) => sum + (s.endMin - s.startMin), 0) / 60;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/clinic/roster?week=${data.prevWeek}`} className="uv-btn-ghost h-9 w-9 p-0" aria-label="Previous week">
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <span className="text-sm font-medium">
          {dayHead(data.days[0]!).date} – {dayHead(data.days[6]!).date}
        </span>
        <Link href={`/clinic/roster?week=${data.nextWeek}`} className="uv-btn-ghost h-9 w-9 p-0" aria-label="Next week">
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <Link href="/clinic/roster" className="uv-btn-ghost h-9 px-3 text-xs">
          This week
        </Link>
        {data.canEdit ? (
          <button type="button" onClick={() => void copyWeek()} disabled={busy} className="uv-btn-secondary ml-auto h-9 gap-1.5 px-3 text-xs">
            <Copy className="size-3.5" aria-hidden /> Copy last week
          </button>
        ) : null}
      </div>
      {notice ? (
        <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand" role="status">
          {notice}
        </p>
      ) : null}

      <div className="uv-panel overflow-x-auto p-0">
        <table className="w-full min-w-[820px] table-fixed border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="w-44 border-b border-border px-3 py-2 font-medium">Team</th>
              {data.days.map((d) => {
                const h = dayHead(d);
                return (
                  <th
                    key={d}
                    className={`border-b border-l border-border px-2 py-2 font-medium ${d === data.today ? "bg-brand-soft/50 text-brand" : ""}`}
                  >
                    {h.dow} <span className="font-normal">{h.date}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {data.staff.map((p) => (
              <tr key={p.userId}>
                <td className="border-b border-border px-3 py-2 align-top">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {p.role === "OWNER" ? "Owner" : "Staff"} · {hours(p.userId)} h
                  </span>
                </td>
                {data.days.map((d) => {
                  const mine = data.shifts.filter((s) => s.userId === p.userId && s.date === d);
                  return (
                    <td key={d} className={`border-b border-l border-border p-1.5 align-top ${d === data.today ? "bg-brand-soft/20" : ""}`}>
                      <div className="flex flex-col gap-1">
                        {mine.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            disabled={!data.canEdit}
                            onClick={() =>
                              setDraft({
                                id: s.id,
                                staffUserId: s.userId,
                                date: s.date,
                                start: hm(s.startMin),
                                end: hm(s.endMin),
                                branchId: s.branchId ?? "",
                                counterId: s.counterId ?? "",
                                note: s.note ?? "",
                              })
                            }
                            className="flex flex-col rounded-lg border border-brand/30 bg-brand-soft/60 px-2 py-1 text-left text-[11px] leading-tight text-brand hover:border-brand disabled:cursor-default"
                          >
                            <span className="font-semibold">
                              {nice(s.startMin)}–{nice(s.endMin)}
                            </span>
                            {branchName(s.branchId) || counterName(s.counterId) ? (
                              <span className="truncate text-foreground/70">
                                {[branchName(s.branchId), counterName(s.counterId)].filter(Boolean).join(" · ")}
                              </span>
                            ) : null}
                          </button>
                        ))}
                        {data.canEdit ? (
                          <button
                            type="button"
                            onClick={() => openNew(p.userId, d)}
                            aria-label={`Add shift for ${p.name} on ${d}`}
                            className="grid h-6 place-items-center rounded-md text-muted-foreground/60 hover:bg-muted hover:text-foreground"
                          >
                            <Plus className="size-3.5" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.staff.length <= 1 ? (
        <p className="text-sm text-muted-foreground">
          Add your receptionists and assistants under{" "}
          <Link href="/clinic/staff" className="text-brand hover:underline">
            Staff
          </Link>{" "}
          to plan their shifts here.
        </p>
      ) : null}

      {draft ? (
        <div ref={dialogRef} className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-label="Shift">
          <form onSubmit={(e) => void save(e)} className="uv-panel db-pop-in flex w-full max-w-md flex-col gap-3 bg-background p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{draft.id ? "Edit shift" : "New shift"}</h2>
              <button type="button" onClick={() => setDraft(null)} className="uv-btn-ghost h-8 w-8 p-0" aria-label="Close">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Team member
              <select
                className="uv-input h-10"
                value={draft.staffUserId}
                onChange={(e) => setDraft({ ...draft, staffUserId: e.target.value })}
              >
                {data.staff.map((s) => (
                  <option key={s.userId} value={s.userId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Day
                <select className="uv-input h-10" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })}>
                  {data.days.map((d) => (
                    <option key={d} value={d}>
                      {dayHead(d).dow} {dayHead(d).date}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                From
                <input type="time" step={900} className="uv-input h-10" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                To
                <input type="time" step={900} className="uv-input h-10" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Branch
                <select
                  className="uv-input h-10"
                  value={draft.branchId}
                  onChange={(e) => setDraft({ ...draft, branchId: e.target.value, counterId: "" })}
                >
                  <option value="">Any</option>
                  {data.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Counter
                <select className="uv-input h-10" value={draft.counterId} onChange={(e) => setDraft({ ...draft, counterId: e.target.value })}>
                  <option value="">None</option>
                  {counters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Note (optional)
              <input className="uv-input h-10" maxLength={120} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </label>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              {draft.id ? (
                <button type="button" disabled={busy} onClick={() => void remove(draft.id!)} className="uv-btn-ghost h-10 gap-1.5 px-3 text-sm text-destructive">
                  <Trash2 className="size-4" aria-hidden /> Delete
                </button>
              ) : null}
              <button type="submit" disabled={busy} className="uv-btn-primary ml-auto h-10 px-5 text-sm disabled:opacity-50">
                Save shift
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
