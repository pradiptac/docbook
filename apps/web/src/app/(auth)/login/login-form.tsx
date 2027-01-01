"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/locale-provider";
import { setRegisterPrefill } from "@/lib/register-prefill";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { fetchRoleHome, safeCallbackPath } from "@/lib/role-home";
import {
  authErrorClass,
  authFieldClass,
  authLabelClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
} from "../auth-styles";

export function LoginForm({ nextPath }: { nextPath?: string | null }) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        if (body?.code === "ACCOUNT_NOT_FOUND") {
          // New here: open "create account" with the email filled in and the
          // same place to come back to (e.g. the slot being booked).
          // The email travels in a short-lived cookie, never in the address bar.
          setRegisterPrefill({ email: String(form.get("email") ?? "").trim(), from: "login" });
          const next = safeCallbackPath(nextPath, "");
          router.push(next ? `/register?${new URLSearchParams({ next })}` : "/register");
          return;
        }
        setError(body?.message ?? "Sign in failed.");
        return;
      }
      const next = safeCallbackPath(nextPath, "");
      router.push(next || (await fetchRoleHome()));
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function onGoogle() {
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: safeCallbackPath(nextPath, "/login/continue"),
      });
      const err =
        result && typeof result === "object" && "error" in result
          ? (result as { error?: { message?: string; code?: string } | null })
              .error
          : null;
      if (err) {
        const code = err.code ?? "";
        setError(
          code === "PROVIDER_NOT_FOUND" || /provider/i.test(err.message ?? "")
            ? "Google sign-in is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET."
            : (err.message ?? "Google sign-in failed."),
        );
        setPending(false);
      }
      // On success Better Auth redirects away; keep pending until then.
    } catch {
      setError(
        "Google sign-in failed. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
      );
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className={authLabelClass}>
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className={authFieldClass}
          placeholder="you@example.com"
        />
      </label>
      <label className={authLabelClass}>
        Password
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={authFieldClass}
          placeholder="••••••••"
        />
      </label>
      <Link href="/forgot-password" className="-mt-2 self-end text-sm font-medium text-brand-ink underline-offset-4 hover:underline">
        {t("auth.forgotPassword")}
      </Link>
      {error ? (
        <p className={`${authErrorClass} db-shake`} role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={authPrimaryButtonClass}
      >
        {pending ? "Signing in…" : "Sign in with email"}
      </button>
      <button
        type="button"
        disabled={pending}
        className={authSecondaryButtonClass}
        onClick={() => void onGoogle()}
      >
        Continue with Google
      </button>
    </form>
  );
}
