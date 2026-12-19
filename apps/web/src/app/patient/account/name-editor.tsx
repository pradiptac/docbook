"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/locale-provider";
import { updateNameAction } from "../actions";

export function NameEditor({ initialName }: { initialName: string }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [draft, setDraft] = useState(initialName);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateNameAction(draft);
      if (result.ok) {
        setName(result.name);
        setEditing(false);
        router.refresh();
      } else {
        setError(
          result.error === "invalid"
            ? t("patient.nameInvalid")
            : "Couldn't save your name. Try again.",
        );
      }
    });
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate font-medium">{name}</p>
        <button
          type="button"
          className="uv-btn-ghost h-8 px-3 text-sm"
          onClick={() => {
            setDraft(name);
            setEditing(true);
          }}
        >
          {t("patient.editName")}
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-2 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          autoFocus
          aria-label={t("patient.name")}
          aria-invalid={error ? true : undefined}
          className="uv-input h-9 min-w-0 flex-1"
          maxLength={80}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
        />
        <button type="submit" className="uv-btn-primary h-9 px-4" disabled={pending}>
          {t("common.save")}
        </button>
        <button
          type="button"
          className="uv-btn-ghost h-9 px-3"
          disabled={pending}
          onClick={() => setEditing(false)}
        >
          {t("common.cancel")}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
