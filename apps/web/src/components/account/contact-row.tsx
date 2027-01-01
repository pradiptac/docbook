"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, CircleAlert, Mail, Smartphone } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

/**
 * Email or mobile number on the Account page: the value, a verified mark, and
 * adding or proving it with a code.
 */
export function ContactRow({ kind, value, verified }: { kind: "email" | "phone"; value: string | null; verified: boolean }) {
  const t = useT();
  const router = useRouter();
  const [step, setStep] = useState<"view" | "edit" | "code">("view");
  const [draft, setDraft] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPhone = kind === "phone";
  const Icon = isPhone ? Smartphone : Mail;
  const label = t(isPhone ? "patient.mobileNumber" : "patient.emailAddress");

  async function call(method: "POST" | "PUT", body: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/me/${kind}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => null)) as { message?: string; phone?: string; email?: string } | null;
      if (res.ok) return data;
      setError(data?.message ?? t("patient.contactFailed"));
    } catch {
      setError(t("patient.contactFailed"));
    } finally {
      setBusy(false);
    }
    return null;
  }

  async function send(to: string) {
    const data = await call("POST", { [kind]: to });
    if (!data) return;
    setSentTo(data[kind] ?? to);
    setCode("");
    setStep("code");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (step === "edit") return send(draft);
    if (!(await call("PUT", { [kind]: sentTo, code }))) return;
    setStep("view");
    router.refresh();
  }

  function close() {
    setError(null);
    setStep("view");
  }

  return (
    <div className="uv-list-row items-start px-3">
      <span
        aria-hidden
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", isPhone ? "bg-hue-mint-soft text-hue-mint" : "bg-hue-sky-soft text-hue-sky")}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="uv-label text-muted-foreground">{label}</p>
        {step === "view" ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className={cn("min-w-0 font-medium break-all", !value && "text-muted-foreground")}>{value ?? t("patient.contactNone")}</p>
            {value ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                  verified ? "bg-hue-mint-soft text-hue-mint" : "bg-hue-amber-soft text-hue-amber",
                )}
              >
                {verified ? <BadgeCheck className="size-3.5" aria-hidden /> : <CircleAlert className="size-3.5" aria-hidden />}
                {t(verified ? "patient.contactVerified" : "patient.contactUnverified")}
              </span>
            ) : null}
            <span className="ml-auto flex gap-2">
              {value && !verified ? (
                <button type="button" disabled={busy} className="uv-btn-ghost h-8 px-3 text-sm" onClick={() => void send(value)}>
                  {t("patient.contactVerify")}
                </button>
              ) : null}
              {isPhone || !value ? (
                <button
                  type="button"
                  className="uv-btn-ghost h-8 px-3 text-sm"
                  onClick={() => {
                    setDraft("");
                    setError(null);
                    setStep("edit");
                  }}
                >
                  {t(value ? "patient.contactChange" : "patient.contactAdd")}
                </button>
              ) : null}
            </span>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-2 pt-1">
            {step === "code" ? <p className="text-sm text-muted-foreground">{t("patient.contactCodeSent", { to: sentTo })}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
              {step === "edit" ? (
                <input
                  key="edit"
                  autoFocus
                  required
                  type={isPhone ? "tel" : "email"}
                  autoComplete={isPhone ? "tel" : "email"}
                  aria-label={label}
                  className="uv-input h-9 min-w-0 flex-1"
                  maxLength={isPhone ? 16 : 200}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
              ) : (
                <input
                  key="code"
                  autoFocus
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-label={t("patient.contactCode")}
                  placeholder={t("patient.contactCode")}
                  className="uv-input h-9 min-w-0 flex-1 tabular-nums"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                />
              )}
              <button type="submit" disabled={busy || (step === "code" && code.length !== 6)} className="uv-btn-primary h-9 px-4 text-sm">
                {t(step === "edit" ? "patient.contactSendCode" : "patient.contactVerify")}
              </button>
              <button type="button" disabled={busy} className="uv-btn-ghost h-9 px-3 text-sm" onClick={close}>
                {t("common.cancel")}
              </button>
            </div>
          </form>
        )}
        {error ? (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
