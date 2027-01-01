"use client";

import { setRegisterPrefill } from "@/lib/register-prefill";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  clampIndianMobileInput,
  isValidIndianMobile,
  toE164IndianMobile,
} from "@docbook/validation";
import { fetchRoleHome, safeCallbackPath } from "@/lib/role-home";

export function OtpLoginForm({ nextPath }: { nextPath?: string | null }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const local = clampIndianMobileInput(phone);
  const e164 = toE164IndianMobile(local);
  const phoneOk = isValidIndianMobile(local);

  function requestOtp() {
    startTransition(async () => {
      setError(null);
      if (!e164) {
        setError("Enter a valid 10-digit Indian mobile number.");
        return;
      }
      const res = await fetch("/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: e164, purpose: "login" }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.code === "ACCOUNT_NOT_FOUND") {
        // New here: no SMS was sent. Open "create account" with the number filled in.
        setRegisterPrefill({ email: "", phone: local, from: "login" });
        const next = safeCallbackPath(nextPath, "");
        router.push(next ? `/register?${new URLSearchParams({ next })}` : "/register");
        return;
      }
      if (!res.ok) {
        setError(data.message ?? "Could not send OTP.");
        return;
      }
      setSent(true);
      setDebugCode(data.debugCode ?? null);
    });
  }

  function verify() {
    startTransition(async () => {
      setError(null);
      if (!e164) {
        setError("Enter a valid 10-digit Indian mobile number.");
        return;
      }
      const res = await fetch("/api/v1/auth/verify-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: e164, code, purpose: "login" }),
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "OTP verification failed.");
        return;
      }
      const next = safeCallbackPath(nextPath, "");
      router.push(next || (await fetchRoleHome()));
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="font-medium text-foreground">Or continue with phone OTP</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="otp-phone" className="text-sm font-medium">
          Phone number
        </label>
        <div className="flex h-11 items-stretch overflow-hidden rounded-xl border border-border bg-card/70 transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/20">
          <span
            aria-hidden
            className="flex items-center border-r border-border bg-muted px-3 text-sm font-medium text-muted-foreground"
          >
            +91
          </span>
          <input
            id="otp-phone"
            className="min-w-0 flex-1 bg-transparent px-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => setPhone(clampIndianMobileInput(e.target.value))}
            disabled={pending || sent}
            inputMode="numeric"
            maxLength={10}
            autoComplete="tel-national"
            aria-describedby="otp-phone-hint"
          />
        </div>
        <p id="otp-phone-hint" className="text-xs text-muted-foreground">
          10-digit Indian mobile (starts with 6–9). We&apos;ll text you a code.
        </p>
      </div>
      {sent ? (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="otp-code" className="text-sm font-medium">
              One-time password
            </label>
            <input
              id="otp-code"
              className="uv-field"
              placeholder="6-digit code"
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, "").slice(0, 8))
              }
              disabled={pending}
              inputMode="numeric"
              maxLength={8}
              autoComplete="one-time-code"
            />
          </div>
          {debugCode ? (
            <p className="text-xs text-muted-foreground">
              Dev OTP: {debugCode}
            </p>
          ) : null}
          <button
            type="button"
            className="uv-btn-primary h-10"
            onClick={verify}
            disabled={pending || code.length < 4}
          >
            Verify & sign in
          </button>
          <button
            type="button"
            className="text-left text-xs text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => {
              setSent(false);
              setCode("");
              setDebugCode(null);
            }}
            disabled={pending}
          >
            Use a different number
          </button>
        </>
      ) : (
        <button
          type="button"
          className="uv-btn-ghost h-10"
          onClick={requestOtp}
          disabled={pending || !phoneOk}
        >
          Send OTP
        </button>
      )}
      {error ? (
        <p className="db-shake text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
