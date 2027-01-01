"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { clearRegisterPrefill } from "@/lib/register-prefill";
import { useRouter } from "next/navigation";
import { CalendarCheck, Gift, UserPlus } from "lucide-react";
import {
  clampIndianMobileInput,
  isValidIndianMobile,
} from "@docbook/validation";
import { useT } from "@/components/i18n/locale-provider";
import { fetchRoleHome, safeCallbackPath } from "@/lib/role-home";

const STEPS = ["name", "contact", "password"] as const;
type Step = (typeof STEPS)[number];

export function RegisterForm({
  nextPath,
  note,
  referralCode = null,
  prefillEmail = "",
  fromLogin = false,
  clearPrefill = false,
}: {
  /** The email came in the one-time register cookie; drop it once shown. */
  clearPrefill?: boolean;
  nextPath?: string | null;
  /** Email typed on the sign-in page that has no account yet. */
  prefillEmail?: string;
  /** Came here because sign-in found no account for that email. */
  fromLogin?: boolean;
  /** Friend's invite code from `?ref=`; claimed when the account is made. */
  referralCode?: string | null;
  /** Line under the progress bar (defaults to the patients-are-free note). */
  note?: string;
}) {
  const router = useRouter();
  const t = useT();
  useEffect(() => {
    if (clearPrefill) clearRegisterPrefill();
  }, [clearPrefill]);
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefillEmail);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [prevStepIndex, setPrevStepIndex] = useState(0);
  const [stepMotion, setStepMotion] = useState<"db-step-forward" | "db-step-back">("db-step-forward");

  const stepIndex = STEPS.indexOf(step);
  const progress = useMemo(
    () => ((stepIndex + 1) / STEPS.length) * 100,
    [stepIndex],
  );
  if (stepIndex !== prevStepIndex) {
    setStepMotion(stepIndex > prevStepIndex ? "db-step-forward" : "db-step-back");
    setPrevStepIndex(stepIndex);
  }

  function nextFromName() {
    if (name.trim().length < 2) {
      setError(t("auth.enterFullName"));
      return;
    }
    setError(null);
    setStep("contact");
  }

  function nextFromContact() {
    const trimmedEmail = email.trim();
    // Match server Zod email: local@domain.tld (rejects "a@b", "test@test").
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t("auth.enterValidEmail"));
      return;
    }
    const trimmedPhone = phone.trim();
    if (trimmedPhone && !isValidIndianMobile(trimmedPhone)) {
      setError(t("auth.enterValidPhone"));
      return;
    }
    setError(null);
    setStep("password");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(t("auth.passwordHint"));
      return;
    }
    setError(null);
    setPending(true);
    try {
      const trimmedPhone = phone.trim();
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          ...(trimmedPhone ? { phone: trimmedPhone } : {}),
          ...(referralCode ? { referralCode } : {}),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          code?: string;
          message?: string;
          details?: { fieldErrors?: Record<string, string[] | undefined> };
        } | null;
        const fieldMsg = body?.details?.fieldErrors
          ? Object.values(body.details.fieldErrors).flat().find(Boolean)
          : undefined;
        setError(body?.code === "PHONE_TAKEN" ? t("auth.phoneTaken") : fieldMsg || body?.message || t("auth.registrationFailed"));
        // The email and mobile are on the step before; take the person there.
        if (body?.code === "PHONE_TAKEN" || body?.code === "EMAIL_OR_PHONE_TAKEN") setStep("contact");
        return;
      }
      const next = safeCallbackPath(nextPath, "");
      router.push(next || (await fetchRoleHome()));
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  const forBooking = Boolean(nextPath?.startsWith("/book/"));

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {fromLogin ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-hue-sky-soft p-3 text-sm text-hue-sky">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-background/70">
            <UserPlus className="size-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block font-medium text-foreground">New here? Let&apos;s create your account</span>
            <span className="block text-muted-foreground">
              There is no account for <span className="font-medium break-all text-foreground">{prefillEmail}</span> yet.
              {forBooking ? " Your selected slot is kept, and booking continues right after." : " It takes about a minute."}
            </span>
          </span>
        </div>
      ) : forBooking ? (
        <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-3 py-2 text-sm text-hue-mint">
          <CalendarCheck className="size-4 shrink-0" aria-hidden />
          Your selected slot is kept. Booking continues right after you sign up.
        </p>
      ) : null}
      <div className="sticky top-0 z-10 -mx-1 bg-background/95 px-1 pb-2 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-medium capitalize text-foreground">
            {step === "name"
              ? t("auth.stepName")
              : step === "contact"
                ? t("auth.stepContact")
                : t("auth.stepPassword")}
          </span>
          <span>
            {t("auth.stepOf", {
              current: stepIndex + 1,
              total: STEPS.length,
            })}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-border/70">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-[310ms] ease-[var(--ease-move)]"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {note ?? t("common.patientsAlwaysFree")}
        </p>
        {referralCode ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand-ink">
            <Gift className="size-3.5" aria-hidden />
            {t("offers.inviteApplied", { code: referralCode })}
          </p>
        ) : null}
      </div>

      <div key={step} className={`flex flex-col gap-4 ${stepMotion}`}>
      {step === "name" ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("auth.fullName")}
            <input
              name="name"
              type="text"
              required
              autoComplete="name"
              autoFocus
              className="uv-field min-h-12 text-base"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {error ? (
            <p
              className="db-shake rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <button
            type="button"
            className="uv-btn-primary mt-1 min-h-12 touch-manipulation"
            onClick={nextFromName}
          >
            {t("common.continue")}
          </button>
        </>
      ) : null}

      {step === "contact" ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("auth.email")}
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              autoFocus
              className="uv-field min-h-12 text-base"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("auth.mobileOptional")}
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="numeric"
              maxLength={16}
              className="uv-field min-h-12 text-base"
              placeholder="10-digit mobile"
              value={phone}
              onChange={(e) => setPhone(clampIndianMobileInput(e.target.value))}
            />
          </label>
          {error ? (
            <p
              className="db-shake rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <button
            type="button"
            className="uv-btn-primary mt-1 min-h-12 touch-manipulation"
            onClick={nextFromContact}
          >
            {t("common.continue")}
          </button>
          <button
            type="button"
            className="uv-btn-secondary min-h-12 touch-manipulation"
            onClick={() => {
              setError(null);
              setStep("name");
            }}
          >
            {t("common.back")}
          </button>
        </>
      ) : null}

      {step === "password" ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("auth.password")}
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              autoFocus
              className="uv-field min-h-12 text-base"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            {t("auth.passwordHint")}
          </p>
          {error ? (
            <p
              className="db-shake rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending || password.length < 8}
            className="uv-btn-primary mt-1 min-h-12 touch-manipulation"
          >
            {pending ? t("auth.creating") : t("auth.createFreeAccount")}
          </button>
          <button
            type="button"
            className="uv-btn-secondary min-h-12 touch-manipulation"
            onClick={() => {
              setError(null);
              setStep("contact");
            }}
          >
            {t("common.back")}
          </button>
        </>
      ) : null}
      </div>
    </form>
  );
}
