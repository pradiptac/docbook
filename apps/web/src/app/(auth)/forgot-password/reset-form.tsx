"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, KeyRound } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { authErrorClass, authFieldClass, authLabelClass, authPrimaryButtonClass, authSecondaryButtonClass } from "../auth-styles";

/** Forgotten password: who you are, then the code we sent and a new password. */
export function ResetForm() {
  const t = useT();
  const [login, setLogin] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"who" | "code" | "done">("who");
  const [debug, setDebug] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; register?: boolean } | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/auth/password-reset", {
        method: step === "who" ? "POST" : "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(step === "who" ? { login: login.trim() } : { login: login.trim(), code, password }),
      });
      const body = (await res.json().catch(() => null)) as { code?: string; message?: string; debugCode?: string } | null;
      if (!res.ok) {
        const unknown = body?.code === "ACCOUNT_NOT_FOUND";
        setError({ text: unknown ? t("auth.noAccountYet", { who: login.trim() }) : (body?.message ?? t("patient.contactFailed")), register: unknown });
        return;
      }
      setDebug(body?.debugCode ?? null);
      setStep(step === "who" ? "code" : "done");
    } catch {
      setError({ text: t("patient.contactFailed") });
    } finally {
      setPending(false);
    }
  }

  if (step === "done") {
    return (
      <div className="flex flex-col gap-4" role="status">
        <p className="flex items-start gap-3 rounded-2xl bg-hue-mint-soft p-3 text-sm">
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-hue-mint" aria-hidden />
          {t("auth.passwordChanged")}
        </p>
        <Link href="/login" className={authPrimaryButtonClass}>
          {t("nav.signIn")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {step === "who" ? (
        <label className={authLabelClass}>
          {t("auth.emailOrMobile")}
          <input
            key="who"
            name="login"
            required
            autoFocus
            autoComplete="username"
            maxLength={200}
            className={authFieldClass}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
          />
        </label>
      ) : (
        <>
          <p className="flex items-start gap-2 rounded-2xl bg-hue-sky-soft p-3 text-sm">
            <KeyRound className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
            <span className="min-w-0 break-words">{t("auth.resetCodeSent", { to: login.trim() })}</span>
          </p>
          {debug ? <p className="text-xs text-muted-foreground">Dev code: {debug}</p> : null}
          <label className={authLabelClass}>
            {t("patient.contactCode")}
            <input
              key="code"
              name="code"
              required
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className={authFieldClass}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <label className={authLabelClass}>
            {t("auth.newPassword")}
            <input
              name="new-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              className={authFieldClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="text-xs font-normal text-muted-foreground">{t("auth.passwordHint")}</span>
          </label>
        </>
      )}
      {error ? (
        <p role="alert" className={`${authErrorClass} db-shake`}>
          {error.text}{" "}
          {error.register ? (
            <Link href="/register" className="font-semibold underline underline-offset-4">
              {t("auth.createOne")}
            </Link>
          ) : null}
        </p>
      ) : null}
      <button type="submit" disabled={pending || (step === "code" && code.length !== 6)} className={authPrimaryButtonClass}>
        {t(step === "who" ? "patient.contactSendCode" : "auth.savePassword")}
      </button>
      {step === "code" ? (
        <button
          type="button"
          disabled={pending}
          className={authSecondaryButtonClass}
          onClick={() => {
            setError(null);
            setCode("");
            setStep("who");
          }}
        >
          {t("common.back")}
        </button>
      ) : null}
    </form>
  );
}
