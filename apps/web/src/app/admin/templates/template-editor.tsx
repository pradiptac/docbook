"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

type Row = {
  id: string;
  key: string;
  channel: string;
  subject: string;
  bodyText: string;
  bodyHtml: string | null;
};

const COLUMNS: DataListColumn[] = [
  { id: "key", header: "Template" },
  { id: "channel", header: "Channel" },
  { id: "subject", header: "Subject" },
  { id: "body", header: "Text", hiddenByDefault: true },
  { id: "actions", header: "Actions", actions: true },
];

export function TemplateEditor({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [key, setKey] = useState("appointment_confirmed");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    const res = await fetch("/api/v1/admin/notification-templates", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        key,
        channel: "EMAIL",
        subject,
        bodyText,
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Save failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-4">
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          Use {"{{patientName}}"}, {"{{doctorName}}"}, {"{{when}}"}, {"{{where}}"},{" "}
          {"{{reason}}"}, {"{{appUrl}}"}.
        </p>
        <label className="flex flex-col gap-1 text-sm">
          Key
          <input
            className="uv-field"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="appointment_confirmed"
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
          Body (text)
          <textarea
            className="uv-field min-h-32"
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          disabled={pending || !subject.trim() || !bodyText.trim()}
          onClick={() => void save()}
        >
          Save template
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
      <DataList
        listId="admin-notification-templates"
        label="Templates"
        columns={COLUMNS}
        cardsClassName="flex flex-col gap-2"
        rows={initial.map((row) => {
          const editButton = (
            <button
              type="button"
              className="text-xs text-primary underline-offset-4 hover:underline"
              onClick={() => {
                setKey(row.key);
                setSubject(row.subject);
                setBodyText(row.bodyText);
              }}
            >
              Edit
            </button>
          );
          return {
            id: row.id,
            cells: {
              key: { v: row.key },
              channel: { v: row.channel },
              subject: { v: row.subject },
              body: { v: row.bodyText },
              actions: { v: null, node: editButton },
            },
            card: (
              <div className="uv-panel p-4 text-sm">
                <p className="font-medium">
                  {row.key}, {row.channel}
                </p>
                <p className="mb-2 text-muted-foreground">{row.subject}</p>
                {editButton}
              </div>
            ),
          };
        })}
        empty={<p className="text-sm text-muted-foreground">No templates yet.</p>}
      />
    </section>
  );
}
