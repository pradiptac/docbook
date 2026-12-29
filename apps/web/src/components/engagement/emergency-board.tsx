"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  Droplets,
  Eye,
  HeartPulse,
  Phone,
  Pill,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldPlus,
  UserRound,
} from "lucide-react";
import type { EmergencyPerson } from "@docbook/business-logic";
import { formatDate, formatIstDateTime } from "@/lib/format-ist";
import { askConfirm } from "@/components/ui/ask";

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const CONDITIONS = [
  "Diabetes",
  "High blood pressure",
  "Asthma",
  "Heart disease",
  "Epilepsy",
  "Thyroid",
  "Kidney disease",
  "COPD",
  "Pregnant",
  "On blood thinners",
];
const RELATIONS = [
  "Spouse",
  "Son",
  "Daughter",
  "Father",
  "Mother",
  "Brother",
  "Sister",
  "Friend",
  "Neighbour",
  "Other",
];

/** Prints only the wallet card. */
const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  #emergency-print, #emergency-print * { visibility: visible !important; }
  #emergency-print { position: absolute; left: 0; top: 0; box-shadow: none !important; }
}`;

type Contact = { name: string; relation: string; phone: string };
const field = "h-10 rounded-lg border border-border bg-background px-3 text-sm";

function blank(p: EmergencyPerson) {
  const c = p.card;
  const contacts: Contact[] = [...(c?.contacts ?? [])];
  while (contacts.length < 3)
    contacts.push({ name: "", relation: "", phone: "" });
  return {
    bloodGroup: c?.bloodGroup ?? "",
    conditions: c?.conditions ?? [],
    contacts,
    notes: c?.notes ?? "",
    enabled: c?.enabled ?? true,
  };
}

function relLabel(r: string) {
  return r === "SELF"
    ? "You"
    : r.charAt(0) + r.slice(1).toLowerCase().replace(/_/g, " ");
}

/** Emergency cards for each person: edit, QR link, print a wallet card. */
export function EmergencyBoard({
  people,
  qr,
  base,
}: {
  people: EmergencyPerson[];
  /** QR SVG per person key ("self" or family member id), for saved cards. */
  qr: Record<string, string>;
  base: string;
}) {
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const person = people[idx]!;
  const key = person.familyMemberId ?? "self";
  const [form, setForm] = useState(() => blank(person));
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(
    null,
  );
  const link = person.card
    ? `${base}/share/emergency/${person.card.token}`
    : null;

  function pick(i: number) {
    setIdx(i);
    setForm(blank(people[i]!));
    setMsg(null);
  }

  async function call(url: string, method: string, body: unknown, ok: string) {
    setBusy(true);
    setMsg(null);
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok)
      return setMsg({
        tone: "err",
        text:
          (await res?.json().catch(() => null))?.message ?? "Could not save.",
      });
    setMsg({ tone: "ok", text: ok });
    router.refresh();
  }

  const save = () =>
    call(
      "/api/v1/me/emergency-cards",
      "PUT",
      {
        familyMemberId: person.familyMemberId,
        ...form,
        contacts: form.contacts.filter((c) => c.name || c.phone),
      },
      "Saved. Print the card or keep the QR on your phone.",
    );
  const rotate = async () => {
    if (!(await askConfirm("Make a new link? The old QR code will stop working.", { confirmLabel: "Make a new link" })))
      return;
    void call(
      "/api/v1/me/emergency-cards/rotate",
      "POST",
      { familyMemberId: person.familyMemberId },
      "New link ready. Print the card again.",
    );
  };

  function downloadQr() {
    const svg = qr[key];
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `emergency-qr-${person.name.replace(/\s+/g, "-").toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const contacts = form.contacts.filter((c) => c.name && c.phone);

  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>
      {people.length > 1 ? (
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Whose card"
        >
          {people.map((p, i) => (
            <button
              key={p.familyMemberId ?? "self"}
              type="button"
              role="tab"
              aria-selected={i === idx}
              onClick={() => pick(i)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                i === idx
                  ? "border-hue-rose bg-hue-rose-soft text-hue-rose"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              <UserRound className="size-4" aria-hidden />
              {p.name}
              {p.card ? (
                <span
                  className="size-1.5 rounded-full bg-hue-mint"
                  aria-label="card saved"
                />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <section className="uv-panel flex flex-col gap-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Droplets className="size-4 text-hue-rose" aria-hidden /> Blood
                group
              </span>
              <select
                value={form.bloodGroup}
                onChange={(e) =>
                  setForm({ ...form, bloodGroup: e.target.value })
                }
                className={field}
              >
                <option value="">Don&apos;t know</option>
                {BLOOD.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="size-4 text-hue-amber" aria-hidden />{" "}
                Allergies
              </span>
              <p className="flex min-h-10 items-center rounded-lg border border-dashed border-border px-3 text-sm text-foreground">
                {person.allergies.length
                  ? person.allergies.join(", ")
                  : "None recorded"}
              </p>
              <Link
                href="/patient/health"
                className="text-xs text-hue-teal hover:underline"
              >
                Edit on your health record
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <HeartPulse className="size-4 text-hue-sky" aria-hidden />{" "}
              Conditions
            </p>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...CONDITIONS, ...form.conditions])].map((c) => {
                const on = form.conditions.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setForm({
                        ...form,
                        conditions: on
                          ? form.conditions.filter((x) => x !== c)
                          : [...form.conditions, c],
                      })
                    }
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${on ? "border-hue-sky bg-hue-sky-soft text-hue-sky" : "border-border text-muted-foreground hover:bg-muted"}`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder="Something else"
                className={`${field} flex-1`}
                maxLength={40}
              />
              <button
                type="button"
                className="h-10 rounded-lg border border-border px-3 text-sm"
                onClick={() => {
                  const v = extra.trim();
                  if (v && !form.conditions.includes(v))
                    setForm({ ...form, conditions: [...form.conditions, v] });
                  setExtra("");
                }}
              >
                Add
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Phone className="size-4 text-hue-mint" aria-hidden /> Who to call
            </p>
            {form.contacts.map((c, i) => (
              <div
                key={i}
                className="grid gap-2 sm:grid-cols-[1fr_140px_160px]"
              >
                <input
                  value={c.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contacts: form.contacts.map((x, j) =>
                        j === i ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder={`Contact ${i + 1} name`}
                  className={field}
                />
                <select
                  value={c.relation}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contacts: form.contacts.map((x, j) =>
                        j === i ? { ...x, relation: e.target.value } : x,
                      ),
                    })
                  }
                  className={field}
                >
                  <option value="">Relation</option>
                  {RELATIONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <input
                  value={c.phone}
                  inputMode="tel"
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contacts: form.contacts.map((x, j) =>
                        j === i ? { ...x, phone: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Phone"
                  className={field}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Pill className="size-4 text-hue-lavender" aria-hidden /> Current
              medicines
            </p>
            <p className="text-sm">
              {person.medicines.length
                ? person.medicines.join(", ")
                : "None on your medicine list"}
            </p>
            <Link
              href="/patient/medicines"
              className="text-xs text-hue-teal hover:underline"
            >
              Taken from your medicines
            </Link>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Anything else a paramedic should know
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm({ ...form, notes: e.target.value.slice(0, 300) })
              }
              rows={2}
              placeholder="Pacemaker, hearing aid, speaks Tamil…"
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="size-4 accent-[var(--hue-teal)]"
            />
            The QR link works (turn off to hide the card)
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="uv-btn-primary h-10 px-5"
            >
              {person.card ? "Save changes" : "Create card"}
            </button>
            {msg ? (
              <p
                role="status"
                className={`text-sm ${msg.tone === "ok" ? "text-hue-mint" : "text-hue-rose"}`}
              >
                {msg.text}
              </p>
            ) : null}
          </div>
        </section>

        <aside className="flex flex-col gap-3">
          <div
            id="emergency-print"
            className="overflow-hidden rounded-2xl border-2 border-hue-rose bg-white text-slate-900 shadow-sm"
          >
            <div className="flex items-center gap-2 bg-hue-rose px-4 py-2 text-white">
              <ShieldPlus className="size-5" aria-hidden />
              <p className="text-sm font-semibold">Emergency card</p>
            </div>
            <div className="flex gap-3 p-4">
              <div className="min-w-0 flex-1 text-xs">
                <p className="text-base font-semibold leading-tight">
                  {person.name}
                </p>
                <p className="text-slate-600">
                  {person.age != null
                    ? `${person.age} years`
                    : relLabel(person.relationship)}
                </p>
                <p className="mt-2">
                  <span className="text-slate-500">Blood group </span>
                  <span className="text-lg font-bold text-red-700">
                    {form.bloodGroup || "–"}
                  </span>
                </p>
                {person.allergies.length ? (
                  <p className="mt-1">
                    <span className="font-semibold text-red-700">
                      Allergic:{" "}
                    </span>
                    {person.allergies.join(", ")}
                  </p>
                ) : null}
                {form.conditions.length ? (
                  <p className="mt-1">
                    <span className="font-semibold">Has: </span>
                    {form.conditions.join(", ")}
                  </p>
                ) : null}
                {contacts[0] ? (
                  <p className="mt-1">
                    <span className="font-semibold">Call: </span>
                    {contacts[0].name}
                    {contacts[0].relation
                      ? ` (${contacts[0].relation})`
                      : ""}{" "}
                    {contacts[0].phone}
                  </p>
                ) : null}
              </div>
              {person.card && qr[key] ? (
                <div className="flex w-24 shrink-0 flex-col items-center gap-1">
                  <div
                    className="w-24"
                    dangerouslySetInnerHTML={{ __html: qr[key]! }}
                  />
                  <p className="text-center text-[10px] leading-tight text-slate-500">
                    Scan for full card
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {person.card ? (
            <div className="uv-panel flex flex-col gap-2 p-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border"
                >
                  <Printer className="size-4 text-hue-teal" aria-hidden /> Print
                  card
                </button>
                <button
                  type="button"
                  onClick={downloadQr}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border"
                >
                  <Download className="size-4 text-hue-sky" aria-hidden /> Save
                  QR
                </button>
                <button
                  type="button"
                  onClick={() =>
                    link &&
                    navigator.clipboard
                      .writeText(link)
                      .then(() => setMsg({ tone: "ok", text: "Link copied." }))
                  }
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border"
                >
                  <Copy className="size-4 text-hue-lavender" aria-hidden /> Copy
                  link
                </button>
                <button
                  type="button"
                  onClick={rotate}
                  disabled={busy}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border"
                >
                  <RefreshCw className="size-4 text-hue-amber" aria-hidden />{" "}
                  New link
                </button>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Eye className="size-3.5" aria-hidden />
                {person.card.viewCount
                  ? `Opened ${person.card.viewCount} time${person.card.viewCount === 1 ? "" : "s"}, last ${formatIstDateTime(person.card.lastViewedAt!)}`
                  : "Not opened yet"}{" "}
                · updated {formatDate(person.card.updatedAt)}
              </p>
              {link ? (
                <a
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-hue-teal hover:underline"
                >
                  See what others see
                </a>
              ) : null}
              <p className="text-xs text-muted-foreground">
                Keep the printed card in your wallet, or save the QR as your
                phone&apos;s lock screen. Anyone who scans it sees this card, so
                keep only what helps in an emergency. You get a notice when
                it&apos;s opened.
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Create the card to get a QR code you can print or keep on your
              phone.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
