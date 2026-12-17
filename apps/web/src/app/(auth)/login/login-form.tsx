"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";

/** Same-origin relative path only (open-redirect safe). */
function safeNextPath(raw: string | null): string {
  if (!raw) return "/patient";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/patient";
  if (raw.includes("://")) return "/patient";
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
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
          message?: string;
        } | null;
        setError(body?.message ?? "Sign in failed.");
        return;
      }
      router.push(safeNextPath(searchParams.get("next")));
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
        callbackURL: safeNextPath(searchParams.get("next")),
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
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="uv-field"
          placeholder="you@example.com"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Password
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="uv-field"
          placeholder="••••••••"
        />
      </label>
      {error ? (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="uv-btn-primary mt-1">
        {pending ? "Signing in…" : "Sign in with email"}
      </button>
      <button
        type="button"
        disabled={pending}
        className="uv-btn-ghost"
        onClick={() => void onGoogle()}
      >
        Continue with Google
      </button>
    </form>
  );
}
