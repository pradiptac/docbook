"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellRing,
  CalendarPlus,
  Check,
  ChevronRight,
  Eye,
  HandHeart,
  KeyRound,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import type { CaregiverLinkDto } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { askConfirm } from "@/components/ui/ask";

type Props = {
  helpers: CaregiverLinkDto[];
  caringFor: CaregiverLinkDto[];
  relations: Record<string, string>;
};

const TONES = [
  "bg-hue-teal-soft text-hue-teal",
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-peach-soft text-hue-peach",
  "bg-hue-mint-soft text-hue-mint",
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

async function call(
  url: string,
  method: string,
  body?: unknown,
): Promise<{ ok: boolean; data: Record<string, unknown> | null }> {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  return { ok: res.ok, data };
}

export function CaregiversBoard({ helpers, caringFor, relations }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState("");
  const [step, setStep] = useState<"form" | "code">("form");
  const [code, setCode] = useState("");
  const [note, setNote] = useState<string | null>(null);

  async function run(
    key: string,
    url: string,
    method: string,
    body?: unknown,
    confirmText?: string,
  ) {
    if (confirmText && !(await askConfirm(confirmText))) return;
    setBusy(key);
    setError(null);
    const r = await call(url, method, body);
    setBusy(null);
    if (!r.ok) {
      setError(String(r.data?.message ?? "Something went wrong. Try again."));
      return false;
    }
    router.refresh();
    return true;
  }

  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!relation) return setError("Choose how you are related.");
    setBusy("request");
    setError(null);
    const r = await call("/api/v1/me/caregivers", "POST", { phone, relation });
    setBusy(null);
    if (!r.ok)
      return setError(String(r.data?.message ?? "Could not send the request."));
    setStep("code");
    setNote(
      "If this number has a DoctorX account, we sent them a code by SMS and a notice in their app. Ask them to read the code to you, or to approve in their app.",
    );
    router.refresh();
  }

  async function confirmCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy("code");
    setError(null);
    const r = await call("/api/v1/me/caregivers/confirm", "POST", {
      phone,
      code,
    });
    setBusy(null);
    if (!r.ok)
      return setError(String(r.data?.message ?? "Incorrect or expired code."));
    setStep("form");
    setPhone("");
    setCode("");
    setRelation("");
    setNote(null);
    router.push(`/patient/caring/${String(r.data?.linkId ?? "")}`);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-hue-teal-soft text-hue-teal">
            <HandHeart className="size-4" aria-hidden />
          </span>
          People you help
        </h2>
        {caringFor.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Look after a parent or relative? Add them below. Once they agree,
            you can see their visits, doses and reports, and book visits for
            them.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {caringFor.map((c, i) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-border px-3 py-2.5"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${TONES[i % TONES.length]}`}
                >
                  {initials(c.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.status === "ACTIVE"
                      ? `You help as: ${c.relationLabel.toLowerCase()} · since ${formatDate(c.since)}`
                      : "Waiting for them to agree"}
                  </p>
                </div>
                {c.status === "ACTIVE" ? (
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <Link
                      href={`/patient/caring/${c.id}`}
                      className="uv-btn-primary h-9 text-sm"
                    >
                      Open
                      <ChevronRight className="size-4" aria-hidden />
                    </Link>
                    <button
                      type="button"
                      disabled={busy === c.id}
                      onClick={() =>
                        run(
                          c.id,
                          `/api/v1/me/caregivers/${c.id}`,
                          "DELETE",
                          undefined,
                          `Stop helping ${c.name}? You will lose access to their care.`,
                        )
                      }
                      className="uv-btn-ghost h-9 text-sm"
                    >
                      Stop
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy === c.id}
                    onClick={() =>
                      run(c.id, `/api/v1/me/caregivers/${c.id}`, "DELETE")
                    }
                    className="uv-btn-ghost h-9 text-sm"
                  >
                    Cancel request
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={step === "form" ? sendRequest : confirmCode}
          className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-3"
        >
          <p className="inline-flex items-center gap-2 text-sm font-semibold">
            <UserPlus className="size-4 text-hue-sky" aria-hidden />
            {step === "form"
              ? "Help someone with their care"
              : "Enter the code they got"}
          </p>
          {step === "form" ? (
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                Their mobile number
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  value={phone}
                  onChange={(e) =>
                    setPhone(
                      e.target.value.replace(/[^\d+ ]/g, "").slice(0, 14),
                    )
                  }
                  placeholder="98xxxxxxxx"
                  className="h-10 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                You are their
                <select
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                  className="h-10 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
                  required
                >
                  <option value="">Choose</option>
                  {Object.entries(relations).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={busy === "request"}
                className="uv-btn-primary h-10 self-end text-sm"
              >
                Send request
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                6-digit code
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="h-10 w-36 rounded-xl border border-border bg-card px-3 text-sm tracking-[0.3em] text-foreground"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={busy === "code" || code.length !== 6}
                className="uv-btn-primary h-10 text-sm"
              >
                <KeyRound className="size-4" aria-hidden />
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setStep("form")}
                className="uv-btn-ghost h-10 text-sm"
              >
                Back
              </button>
            </div>
          )}
          {note ? (
            <p className="text-xs text-muted-foreground">{note}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            They must already use DoctorX with this number. Nothing is shared
            until they agree, and they can stop it any time.
          </p>
        </form>
      </section>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          People who help you
        </h2>
        {helpers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No one helps with your care yet. A son or daughter can ask from
            their own DoctorX account; you decide.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {helpers.map((h, i) => (
              <li
                key={h.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-border px-3 py-2.5"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${TONES[(i + 2) % TONES.length]}`}
                >
                  {initials(h.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{h.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {h.status === "ACTIVE"
                      ? `${h.relationLabel} · helping since ${formatDate(h.since)}`
                      : `${h.relationLabel} · asked on ${formatDate(h.since)}`}
                  </p>
                </div>
                {h.status === "PENDING" ? (
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <button
                      type="button"
                      disabled={busy === h.id}
                      onClick={() =>
                        run(h.id, `/api/v1/me/caregivers/${h.id}`, "PUT", {
                          approve: true,
                        })
                      }
                      className="uv-btn-primary h-9 text-sm"
                    >
                      <Check className="size-4" aria-hidden />
                      Allow
                    </button>
                    <button
                      type="button"
                      disabled={busy === h.id}
                      onClick={() =>
                        run(h.id, `/api/v1/me/caregivers/${h.id}`, "PUT", {
                          approve: false,
                        })
                      }
                      className="uv-btn-ghost h-9 text-sm"
                    >
                      <X className="size-4" aria-hidden />
                      Decline
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy === h.id}
                    onClick={() =>
                      run(
                        h.id,
                        `/api/v1/me/caregivers/${h.id}`,
                        "DELETE",
                        undefined,
                        `Stop sharing your care with ${h.name}?`,
                      )
                    }
                    className="uv-btn-ghost h-9 text-sm"
                  >
                    Stop sharing
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <ul className="grid gap-2 text-[13px] sm:grid-cols-3">
          {[
            {
              icon: Eye,
              tone: "text-hue-sky",
              text: "They see your visits, medicines, doses and reports.",
            },
            {
              icon: CalendarPlus,
              tone: "text-hue-mint",
              text: "They can book visits for you, paid at the visit.",
            },
            {
              icon: BellRing,
              tone: "text-hue-peach",
              text: "They can get a daily alert if you miss a dose.",
            },
          ].map((x) => (
            <li
              key={x.text}
              className="flex items-start gap-2 rounded-xl bg-muted/50 px-3 py-2"
            >
              <x.icon
                className={`mt-0.5 size-4 shrink-0 ${x.tone}`}
                aria-hidden
              />
              <span>{x.text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
