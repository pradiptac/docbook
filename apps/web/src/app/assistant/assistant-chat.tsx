"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

type Suggestion = {
  id: string;
  slug: string;
  displayName: string | null;
  specialities: string[];
  city: string | null;
  feePaise: number | null;
  nextAvailableAt: string | null;
  bookUrl: string;
  profileUrl: string;
};

type Turn = {
  role: "user" | "assistant";
  text: string;
  suggestions?: Suggestion[];
  searchUrl?: string;
};

function formatWhen(iso: string | null) {
  if (!iso) return "Availability TBD";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function AssistantChat() {
  const [pending, startTransition] = useTransition();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([
    {
      role: "assistant",
      text: "Tell me what care you need — for example “dermatologist in Pune tomorrow” or “cardiologist near Delhi”. I’ll suggest bookable doctors.",
    },
  ]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const message = input.trim();
    if (!message) return;
    setError(null);
    setInput("");
    setTurns((t) => [...t, { role: "user", text: message }]);

    startTransition(async () => {
      try {
        const res = await fetch("/api/v1/assistant/booking", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            message?: string;
          } | null;
          setError(body?.message ?? "The assistant couldn't answer just now. Please try again.");
          return;
        }
        const data = (await res.json()) as {
          reply: string;
          suggestions: Suggestion[];
          searchUrl: string;
        };
        setTurns((t) => [
          ...t,
          {
            role: "assistant",
            text: data.reply,
            suggestions: data.suggestions,
            searchUrl: data.searchUrl,
          },
        ]);
      } catch {
        setInput(message);
        setError("Could not reach the assistant. Check your connection and try again.");
      }
    });
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {turns.map((turn, i) => (
          <li
            key={`${turn.role}-${i}`}
            className={
              turn.role === "user"
                ? "ml-8 rounded-2xl bg-primary/10 px-4 py-3 text-sm"
                : "mr-4 flex flex-col gap-3"
            }
          >
            {turn.role === "assistant" ? (
              <p className="text-sm text-muted-foreground">{turn.text}</p>
            ) : (
              <p>{turn.text}</p>
            )}
            {turn.suggestions && turn.suggestions.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {turn.suggestions.map((s) => (
                  <li
                    key={s.id}
                    className="uv-panel flex flex-col gap-2 p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-lg font-medium">
                          {s.displayName ?? s.slug}
                        </p>
                        <p className="text-muted-foreground">
                          {s.specialities.join(", ") || "Doctor"}
                          {s.city ? `, ${s.city}` : ""}
                          {s.feePaise != null
                            ? `, ₹${(s.feePaise / 100).toFixed(0)}`
                            : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatWhen(s.nextAvailableAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link href={s.bookUrl} className="uv-btn-primary h-9 px-3">
                          Book
                        </Link>
                        <Link
                          href={s.profileUrl}
                          className="uv-btn-secondary h-9 px-3"
                        >
                          Profile
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {turn.searchUrl ? (
              <Link
                href={turn.searchUrl}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Open full search
              </Link>
            ) : null}
          </li>
        ))}
      </ul>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <form onSubmit={(e) => void send(e)} className="flex flex-col gap-2 sm:flex-row">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="sr-only">Ask the booking assistant</span>
          <input
            className="uv-input h-11 w-full"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. pediatrician in Bengaluru tomorrow"
            disabled={pending}
            aria-label="Ask the booking assistant"
          />
        </label>
        <button
          type="submit"
          className="uv-btn-primary h-11 px-5"
          disabled={pending}
        >
          {pending ? "Thinking…" : "Ask"}
        </button>
      </form>
    </section>
  );
}
