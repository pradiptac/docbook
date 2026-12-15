"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
          phone: String(form.get("phone") ?? "") || undefined,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Registration failed.");
        return;
      }
      router.push("/patient");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Full name
        <input
          name="name"
          type="text"
          required
          autoComplete="name"
          className="uv-field"
          placeholder="Your name"
        />
      </label>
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
        Mobile{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          className="uv-field"
          placeholder="+91…"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Password
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="uv-field"
          placeholder="At least 8 characters"
        />
      </label>
      {error ? (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="uv-btn-primary mt-1">
        {pending ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
