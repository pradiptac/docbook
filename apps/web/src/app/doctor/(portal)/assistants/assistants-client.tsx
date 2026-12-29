"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CalendarX2,
  Check,
  Copy,
  ListOrdered,
  Mail,
  MessageCircle,
  Send,
  Trash2,
  UserPlus,
  Users,
  type LucideIcon,
  HeartPulse,
} from "lucide-react";
import { EntityAvatar } from "@/components/admin/people-ui";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

const ASSISTANT_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "email", header: "Email" },
  { id: "since", header: "Since" },
  { id: "can", header: "What they can do" },
  { id: "actions", header: "Actions", actions: true },
];

const INVITE_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "email", header: "Email" },
  { id: "can", header: "What they can do" },
  { id: "until", header: "Until" },
  { id: "actions", header: "Actions", actions: true },
];

type Perm = "queue" | "booking" | "schedule" | "patients" | "intake";
type PermInfo = { key: Perm; label: string; hint: string };
type Assistant = { id: string; name: string; email: string; phone: string | null; permissions: Perm[]; since: string };
type Invite = { id: string; email: string; name: string | null; permissions: Perm[]; expiresAt: string; expired: boolean };

const PERM_LOOK: Record<Perm, { icon: LucideIcon; tone: string }> = {
  queue: { icon: ListOrdered, tone: "bg-hue-teal-soft text-hue-teal" },
  booking: { icon: CalendarClock, tone: "bg-hue-lavender-soft text-hue-lavender" },
  schedule: { icon: CalendarX2, tone: "bg-hue-amber-soft text-hue-amber" },
  patients: { icon: Users, tone: "bg-hue-sky-soft text-hue-sky" },
  intake: { icon: HeartPulse, tone: "bg-hue-peach-soft text-hue-peach" },
};

const day = (iso: string) => formatDate(iso);

async function call(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } }).catch(() => null);
  const body = res ? await res.json().catch(() => ({})) : {};
  return { ok: Boolean(res?.ok), body: body as Record<string, unknown> };
}

export function AssistantsClient({
  initial,
  permissions,
}: {
  initial: { assistants: Assistant[]; invitations: Invite[] };
  permissions: PermInfo[];
}) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<Perm[]>(["queue", "booking", "schedule"]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ url: string; email: string; emailSent: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const label = Object.fromEntries(permissions.map((p) => [p.key, p.label])) as Record<Perm, string>;

  const refresh = () => startTransition(() => router.refresh());
  const toggle = (list: Perm[], p: Perm) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("invite");
    const { ok, body } = await call("/api/v1/doctors/me/assistants", {
      method: "POST",
      body: JSON.stringify({ email, name: name || undefined, permissions: chosen }),
    });
    setBusy(null);
    if (!ok) {
      setError(String(body.message ?? "Could not send the invitation."));
      return;
    }
    setSent({ url: String(body.inviteUrl), email, emailSent: Boolean(body.emailSent) });
    setCopied(false);
    setEmail("");
    setName("");
    refresh();
  }

  async function act(id: string, url: string, init: RequestInit) {
    setError(null);
    setBusy(id);
    const { ok, body } = await call(url, init);
    setBusy(null);
    if (!ok) setError(String(body.message ?? "That did not work. Try again."));
    else refresh();
  }

  const removeButton = (a: Assistant) => (
    <button
      type="button"
      disabled={busy === a.id}
      onClick={async () => {
        if (await askConfirm(`Remove ${a.name}? They will no longer see your practice.`, { confirmLabel: "Remove", destructive: true })) {
          void act(a.id, `/api/v1/doctors/me/assistants/${a.id}`, { method: "DELETE" });
        }
      }}
      className="uv-btn-ghost h-8 gap-1.5 px-2 text-xs text-destructive"
    >
      <Trash2 className="size-3.5" aria-hidden /> Remove
    </button>
  );
  const cancelButton = (i: Invite) => (
    <button
      type="button"
      disabled={busy === i.id}
      onClick={() => void act(i.id, `/api/v1/doctors/me/assistants/invitations/${i.id}/revoke`, { method: "POST" })}
      className="uv-btn-ghost h-8 px-2 text-xs"
    >
      Cancel
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={invite} className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <UserPlus className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold">Invite an assistant</h2>
            <p className="text-sm text-muted-foreground">They get an email with a link. The link works for 7 days.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="assistant@example.com"
              className="uv-input h-10"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Name <span className="sr-only">(optional)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" className="uv-input h-10" />
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">What can they do?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {permissions.map((p) => {
              const on = chosen.includes(p.key);
              const look = PERM_LOOK[p.key];
              const Icon = look.icon;
              return (
                <label
                  key={p.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    on ? "border-brand bg-brand-soft/60" : "border-border hover:border-foreground/30"
                  }`}
                >
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => setChosen((c) => toggle(c, p.key))} />
                  <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${look.tone}`}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{p.label}</span>
                    <span className="block text-xs text-muted-foreground">{p.hint}</span>
                  </span>
                  <span
                    aria-hidden
                    className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border ${
                      on ? "border-brand bg-brand text-on-brand" : "border-border"
                    }`}
                  >
                    {on ? <Check className="size-3.5" /> : null}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {error ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy === "invite" || !email || !chosen.length}
          className="uv-btn-primary h-10 w-fit gap-2 px-4 disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden />
          {busy === "invite" ? "Sending…" : "Send invitation"}
        </button>
      </form>

      {sent ? (
        <section className="uv-panel flex flex-col gap-3 border-hue-mint/40 p-4 sm:p-5" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-mint-soft text-hue-mint">
              <Mail className="size-4" aria-hidden />
            </span>
            <p className="text-sm">
              {sent.emailSent ? `Invitation emailed to ${sent.email}.` : `Invitation ready for ${sent.email}.`} You can also send
              this link yourself.
            </p>
          </div>
          <p className="break-all rounded-lg bg-muted px-3 py-2 font-mono text-xs">{sent.url}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm"
              onClick={() => {
                void navigator.clipboard?.writeText(sent.url).then(() => setCopied(true));
              }}
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm"
              href={`https://wa.me/?text=${encodeURIComponent(`Join my practice on DoctorX as my assistant: ${sent.url}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="size-4" aria-hidden />
              Share on WhatsApp
            </a>
          </div>
        </section>
      ) : null}

      <section className="uv-panel flex flex-col p-4 sm:p-5" aria-labelledby="team-h" aria-busy={refreshing}>
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-teal-soft text-hue-teal">
            <Users className="size-4" aria-hidden />
          </span>
          <h2 id="team-h" className="font-semibold">
            Your assistants <span className="font-normal text-muted-foreground">({initial.assistants.length})</span>
          </h2>
        </div>
        {initial.assistants.length ? (
          <DataList
            listId="doctor-assistants"
            label="Your assistants"
            columns={ASSISTANT_COLUMNS}
            cardsClassName="divide-y divide-border"
            rows={initial.assistants.map((a) => ({
              id: a.id,
              cells: {
                name: { v: a.name },
                email: { v: a.email },
                since: { v: day(a.since), sort: a.since },
                can: { v: a.permissions.map((p) => label[p]).join(", ") },
                actions: { v: null, node: removeButton(a) },
              },
              card: (
                <div className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <EntityAvatar name={a.name} kind="staff" />
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="truncate text-sm font-medium">{a.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.email} · since {day(a.since)}
                      </p>
                    </div>
                    {removeButton(a)}
                  </div>
                  <div className="ml-13 flex flex-wrap gap-1.5" role="group" aria-label={`What ${a.name} can do`}>
                    {permissions.map((p) => {
                      const on = a.permissions.includes(p.key);
                      return (
                        <button
                          key={p.key}
                          type="button"
                          aria-pressed={on}
                          disabled={busy === a.id || (on && a.permissions.length === 1)}
                          onClick={() =>
                            void act(a.id, `/api/v1/doctors/me/assistants/${a.id}`, {
                              method: "PATCH",
                              body: JSON.stringify({ permissions: toggle(a.permissions, p.key) }),
                            })
                          }
                          title={p.hint}
                          className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                            on
                              ? `border-transparent ${PERM_LOOK[p.key].tone}`
                              : "border-border text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {on ? <Check className="size-3" aria-hidden /> : null}
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ),
            }))}
          />
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No assistants yet. Invite one above.</p>
        )}
      </section>

      {initial.invitations.length ? (
        <section className="uv-panel flex flex-col p-4 sm:p-5" aria-labelledby="pending-h">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-amber-soft text-hue-amber">
              <Mail className="size-4" aria-hidden />
            </span>
            <h2 id="pending-h" className="font-semibold">
              Waiting to accept <span className="font-normal text-muted-foreground">({initial.invitations.length})</span>
            </h2>
          </div>
          <DataList
            listId="doctor-assistant-invitations"
            label="Waiting to accept"
            columns={INVITE_COLUMNS}
            cardsClassName="divide-y divide-border"
            rows={initial.invitations.map((i) => ({
              id: i.id,
              cells: {
                name: { v: i.name },
                email: { v: i.email },
                can: { v: i.permissions.map((p) => label[p]).join(", ") },
                until: { v: day(i.expiresAt), sort: i.expiresAt, node: i.expired ? "Expired" : undefined },
                actions: { v: null, node: cancelButton(i) },
              },
              card: (
                <div className="flex flex-wrap items-center gap-3 py-3">
                  <EntityAvatar name={i.name ?? i.email} kind="staff" size="sm" />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-medium">{i.name ?? i.email}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {i.name ? `${i.email} · ` : ""}
                      {i.permissions.map((p) => label[p]).join(", ")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      i.expired ? "bg-muted text-muted-foreground" : "bg-hue-amber-soft text-hue-amber"
                    }`}
                  >
                    {i.expired ? "Expired" : `Until ${day(i.expiresAt)}`}
                  </span>
                  {cancelButton(i)}
                </div>
              ),
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}
