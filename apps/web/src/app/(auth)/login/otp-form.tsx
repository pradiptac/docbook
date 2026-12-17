"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function OtpLoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function requestOtp() {
    startTransition(async () => {
      setError(null);
      const res = await fetch("/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, purpose: "login" }),
      });
      const data = await res.json().catch(() => ({}));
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
      const res = await fetch("/api/v1/auth/verify-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, code, purpose: "login" }),
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "OTP verification failed.");
        return;
      }
      router.push(nextPath || "/patient");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="font-medium" id="otp-login-heading">
        Or continue with phone OTP
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="sr-only">Phone number</span>
        <input
          className="uv-input min-h-11"
          placeholder="+91…"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={pending}
          inputMode="tel"
          autoComplete="tel"
          aria-labelledby="otp-login-heading"
        />
      </label>
      {sent ? (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="sr-only">One-time password</span>
            <input
              className="uv-input min-h-11"
              placeholder="6-digit OTP"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={pending}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="One-time password"
            />
          </label>
          {debugCode ? (
            <p className="text-xs text-muted-foreground">Dev OTP: {debugCode}</p>
          ) : null}
          <button
            type="button"
            className="uv-btn-primary h-10"
            onClick={verify}
            disabled={pending || code.length < 4}
          >
            Verify & sign in
          </button>
        </>
      ) : (
        <button
          type="button"
          className="uv-btn-ghost h-10"
          onClick={requestOtp}
          disabled={pending || phone.trim().length < 8}
        >
          Send OTP
        </button>
      )}
      {error ? <p className="text-destructive">{error}</p> : null}
    </div>
  );
}
