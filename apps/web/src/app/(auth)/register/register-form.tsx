"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const STEPS = ["name", "contact", "password"] as const;
type Step = (typeof STEPS)[number];

export function RegisterForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const stepIndex = STEPS.indexOf(step);
  const progress = useMemo(
    () => ((stepIndex + 1) / STEPS.length) * 100,
    [stepIndex],
  );

  function nextFromName() {
    if (name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    setError(null);
    setStep("contact");
  }

  function nextFromContact() {
    if (!email.trim().includes("@")) {
      setError("Enter a valid email.");
      return;
    }
    setError(null);
    setStep("password");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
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
      <div className="sticky top-0 z-10 -mx-1 bg-background/95 px-1 pb-2 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-medium uppercase tracking-wide text-foreground">
            {step}
          </span>
          <span>
            Step {stepIndex + 1} of {STEPS.length}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-border/70">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Patients are always free. Three quick steps.
        </p>
      </div>

      {step === "name" ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Full name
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
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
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
            Continue
          </button>
        </>
      ) : null}

      {step === "contact" ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Email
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
            Mobile{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              className="uv-field min-h-12 text-base"
              placeholder="+91…"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          {error ? (
            <p
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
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
            Continue
          </button>
          <button
            type="button"
            className="uv-btn-secondary min-h-12 touch-manipulation"
            onClick={() => {
              setError(null);
              setStep("name");
            }}
          >
            Back
          </button>
        </>
      ) : null}

      {step === "password" ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Password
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
            Use at least 8 characters.
          </p>
          {error ? (
            <p
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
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
            {pending ? "Creating…" : "Create free account"}
          </button>
          <button
            type="button"
            className="uv-btn-secondary min-h-12 touch-manipulation"
            onClick={() => {
              setError(null);
              setStep("contact");
            }}
          >
            Back
          </button>
        </>
      ) : null}
    </form>
  );
}
