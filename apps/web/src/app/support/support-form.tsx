"use client";

import { useState } from "react";

export function SupportForm() {
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/support/tickets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, subject, body }),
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
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <p className="uv-panel p-5 text-sm">
        Thanks — your message was received. Our team will follow up by email.
      </p>
    );
  }

  return (
    <div className="uv-panel flex flex-col gap-3 p-5">
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input
          className="uv-field"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Subject
        <input
          className="uv-field"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Message
        <textarea
          className="uv-field min-h-32"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <button
        type="button"
        className="uv-btn-primary h-11 w-fit"
        disabled={loading}
        onClick={() => void submit()}
      >
        {loading ? "Sending…" : "Send message"}
      </button>
    </div>
  );
}
