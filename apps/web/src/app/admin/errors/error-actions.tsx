"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing } from "lucide-react";
import { tell } from "@/components/ui/ask";

const OPTIONS = [
  { value: "OPEN", label: "Open" },
  { value: "FIXED", label: "Fixed" },
  { value: "IGNORED", label: "Ignored" },
];

export function ErrorStatusSelect({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (value: string) =>
    start(async () => {
      const res = await fetch(`/api/v1/admin/errors/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: value }),
      }).catch(() => null);
      if (!res?.ok) await tell("That could not be saved. Try again.");
      router.refresh();
    });
  return (
    <select
      aria-label="Mark as"
      className="uv-input h-9 w-28 text-sm"
      value={status}
      disabled={pending}
      onChange={(e) => change(e.target.value)}
    >
      {OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

type Sent = { notices: number; emails: number; emailProvider: string; whatsapp: number; whatsappOn: boolean };

export function TestAlertButton() {
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const res = await fetch("/api/v1/admin/errors/test-alert", { method: "POST" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (Sent & { message?: string }) | null;
    setBusy(false);
    if (!res?.ok || !body) return tell(body?.message ?? "The test could not be sent. Try again.");
    const email =
      body.emailProvider === "console"
        ? "No email was sent: email is not set up in Settings."
        : body.emails
          ? `Emails sent: ${body.emails}.`
          : "No email was sent. Check the alert settings.";
    const whatsapp = body.whatsappOn ? ` WhatsApp messages sent: ${body.whatsapp}.` : "";
    return tell(`Notices in DoctorX: ${body.notices}. ${email}${whatsapp}`);
  };
  return (
    <button type="button" className="uv-btn-ghost h-10 gap-2" disabled={busy} onClick={() => void send()}>
      <BellRing className="size-4 text-hue-amber" aria-hidden />
      {busy ? "Sending…" : "Send a test alert"}
    </button>
  );
}
