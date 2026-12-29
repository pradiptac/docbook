"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

type Row = {
  id: string;
  key: string;
  bodyText: string;
  dltHeader: string | null;
  dltTemplateId: string | null;
  dltStatus: string;
  dltRejectionReason: string | null;
};

const COLUMNS: DataListColumn[] = [
  { id: "key", header: "Template" },
  { id: "status", header: "Status" },
  { id: "header", header: "Header" },
  { id: "templateId", header: "DLT ID" },
  { id: "body", header: "SMS text" },
  { id: "rejection", header: "Why rejected" },
  { id: "actions", header: "Actions", actions: true },
];

export function DltManager({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState("appointment_confirmed");
  const [header, setHeader] = useState("DOCBOK");
  const [bodyText, setBodyText] = useState(
    "Hi {{patientName}}, your visit with {{doctorName}} is confirmed for {{when}}.",
  );

  async function saveDraft() {
    setError(null);
    const res = await fetch("/api/v1/admin/dlt/templates", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        key,
        dltHeader: header,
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

  async function submit(templateKey: string) {
    setError(null);
    const res = await fetch("/api/v1/admin/dlt/templates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: templateKey, resubmit: true }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Submit failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-6">
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          Draft SMS content + DLT header, then submit. Console provider
          auto-approves locally; set <code>DLT_PROVIDER=manual</code> to leave
          as SUBMITTED.
        </p>
        <label className="flex flex-col gap-1 text-sm">
          Template key
          <input
            className="uv-input h-10"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          DLT header (3–6 chars)
          <input
            className="uv-input h-10"
            value={header}
            onChange={(e) => setHeader(e.target.value)}
            maxLength={6}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          SMS body
          <textarea
            className="uv-input min-h-28 py-2"
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
          />
        </label>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          disabled={pending}
          onClick={() => void saveDraft()}
        >
          Save draft
        </button>
      </div>

      <DataList
        listId="admin-dlt-templates"
        label="SMS DLT templates"
        columns={COLUMNS}
        rows={initial.map((row) => {
          const submitButton = (
            <button
              type="button"
              className="uv-btn-secondary h-8 w-fit px-3 text-xs"
              disabled={pending}
              onClick={() => void submit(row.key)}
            >
              Submit to DLT provider
            </button>
          );
          return {
            id: row.id,
            cells: {
              key: { v: row.key },
              status: { v: row.dltStatus },
              header: { v: row.dltHeader },
              templateId: { v: row.dltTemplateId },
              body: { v: row.bodyText, node: <span className="line-clamp-2 min-w-56">{row.bodyText}</span> },
              rejection: { v: row.dltRejectionReason },
              actions: { v: null, node: submitButton },
            },
            card: (
              <div className="uv-panel flex flex-col gap-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{row.key}</p>
                  <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">
                    {row.dltStatus}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  Header {row.dltHeader ?? "—"}
                  {row.dltTemplateId ? `, ID ${row.dltTemplateId}` : ""}
                </p>
                <p className="whitespace-pre-wrap">{row.bodyText}</p>
                {row.dltRejectionReason ? (
                  <p className="text-destructive">{row.dltRejectionReason}</p>
                ) : null}
                {submitButton}
              </div>
            ),
          };
        })}
        empty={<p className="text-muted-foreground">No SMS DLT templates yet.</p>}
      />
    </section>
  );
}
