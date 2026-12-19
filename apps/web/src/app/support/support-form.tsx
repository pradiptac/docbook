"use client";

import { useState } from "react";

type Field = "email" | "subject" | "body";
type FieldErrors = Partial<Record<Field, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors createSupportTicketSchema so people see clear messages before sending. */
function validate(values: Record<Field, string>): FieldErrors {
  const errors: FieldErrors = {};
  const email = values.email.trim();
  const subject = values.subject.trim();
  const body = values.body.trim();
  if (!email) errors.email = "Please enter your email so we can reply.";
  else if (!EMAIL_RE.test(email) || email.length > 255)
    errors.email = "That email doesn't look right — please check it.";
  if (!subject) errors.subject = "Please add a short subject.";
  else if (subject.length < 3) errors.subject = "Subject needs at least 3 characters.";
  if (!body) errors.body = "Please tell us how we can help.";
  else if (body.length < 10) errors.body = "Please add a little more detail (at least 10 characters).";
  return errors;
}

export function SupportForm() {
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const errors = validate({ email, subject, body });
    setFieldErrors(errors);
    const firstInvalid = (["email", "subject", "body"] as const).find((k) => errors[k]);
    if (firstInvalid) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/support/tickets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          subject: subject.trim(),
          body: body.trim(),
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(json?.message ?? "Could not submit ticket.");
        return;
      }
      setDone(true);
      setSubject("");
      setBody("");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function clear(field: Field) {
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  if (done) {
    return (
      <p className="uv-panel p-5 text-sm" role="status">
        Thanks — your message was received. Our team will follow up by email.
      </p>
    );
  }

  const hint = (field: Field) =>
    fieldErrors[field] ? (
      <span id={`support-${field}-error`} className="text-xs text-destructive">
        {fieldErrors[field]}
      </span>
    ) : null;

  return (
    <form
      noValidate
      onSubmit={(e) => void submit(e)}
      className="uv-panel flex flex-col gap-3 p-5"
    >
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input
          name="email"
          className="uv-field"
          type="email"
          autoComplete="email"
          required
          maxLength={255}
          value={email}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "support-email-error" : undefined}
          onChange={(e) => {
            setEmail(e.target.value);
            clear("email");
          }}
          placeholder="you@example.com"
        />
        {hint("email")}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Subject
        <input
          name="subject"
          className="uv-field"
          required
          maxLength={160}
          value={subject}
          aria-invalid={Boolean(fieldErrors.subject)}
          aria-describedby={fieldErrors.subject ? "support-subject-error" : undefined}
          onChange={(e) => {
            setSubject(e.target.value);
            clear("subject");
          }}
        />
        {hint("subject")}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Message
        <textarea
          name="body"
          className="uv-field min-h-32"
          required
          maxLength={5000}
          value={body}
          aria-invalid={Boolean(fieldErrors.body)}
          aria-describedby={fieldErrors.body ? "support-body-error" : undefined}
          onChange={(e) => {
            setBody(e.target.value);
            clear("body");
          }}
        />
        {hint("body")}
      </label>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="uv-btn-primary h-11 w-fit disabled:opacity-50"
        disabled={loading}
      >
        {loading ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
