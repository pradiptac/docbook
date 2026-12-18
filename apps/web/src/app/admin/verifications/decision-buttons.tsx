"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MoreHorizontal } from "lucide-react";
import { Menu } from "@base-ui/react/menu";

export type VerificationKind = "doctors" | "clinics";
export type VerificationDecision =
  | "approve"
  | "reject"
  | "suspend"
  | "under_review";

/** POST one decision; resolves to an error message or null on success. */
export async function submitVerificationDecision(
  kind: VerificationKind,
  id: string,
  decision: VerificationDecision,
  rejectionReason?: string,
): Promise<string | null> {
  const res = await fetch(
    `/api/v1/admin/verifications/${kind}/${encodeURIComponent(id)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        decision,
        ...(decision === "reject" && rejectionReason
          ? { rejectionReason }
          : {}),
      }),
    },
  );
  if (res.ok) return null;
  const body = (await res.json().catch(() => null)) as {
    message?: string;
  } | null;
  return body?.message ?? "Decision failed.";
}

export function allowedDecisions(status: string) {
  return {
    claim: status === "PENDING",
    approve:
      status === "PENDING" ||
      status === "UNDER_REVIEW" ||
      status === "SUSPENDED",
    reject:
      status === "PENDING" ||
      status === "UNDER_REVIEW" ||
      status === "APPROVED",
    suspend: status === "APPROVED" || status === "UNDER_REVIEW",
  };
}

const itemClass =
  "flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]";

/**
 * Compact per-row control: one primary action plus a menu. The rejection
 * reason field only appears once "Reject…" is chosen.
 */
export function VerificationDecisionButtons({
  kind,
  id,
  name,
  status,
}: {
  kind: VerificationKind;
  id: string;
  name: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const allowed = allowedDecisions(status);
  const disabled = pending || busy;

  async function decide(decision: VerificationDecision) {
    setError(null);
    setBusy(true);
    const message = await submitVerificationDecision(
      kind,
      id,
      decision,
      reason.trim() || undefined,
    );
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    setRejecting(false);
    setReason("");
    startTransition(() => router.refresh());
  }

  const hasMenu = allowed.claim || allowed.suspend || allowed.reject;

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center justify-end gap-1.5">
        {allowed.approve ? (
          <button
            type="button"
            className="uv-btn-primary h-9 min-h-9 px-3 text-sm max-md:min-h-11"
            disabled={disabled}
            onClick={() => void decide("approve")}
          >
            Approve
          </button>
        ) : null}
        {hasMenu ? (
          <Menu.Root>
            <Menu.Trigger
              aria-label={`More decisions for ${name}`}
              disabled={disabled}
              className="db-press inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-foreground/[.06] disabled:opacity-50"
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={4} className="z-50">
                <Menu.Popup className="db-popover min-w-44 rounded-[12px] border border-border bg-popover p-1 shadow-med outline-none">
                  {allowed.claim ? (
                    <Menu.Item
                      className={itemClass}
                      onClick={() => void decide("under_review")}
                    >
                      Claim review
                    </Menu.Item>
                  ) : null}
                  {allowed.suspend ? (
                    <Menu.Item
                      className={itemClass}
                      onClick={() => void decide("suspend")}
                    >
                      Suspend
                    </Menu.Item>
                  ) : null}
                  {allowed.reject ? (
                    <Menu.Item
                      className={`${itemClass} text-destructive`}
                      onClick={() => setRejecting(true)}
                    >
                      Reject…
                    </Menu.Item>
                  ) : null}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ) : null}
      </div>
      {rejecting ? (
        <form
          className="flex w-[24rem] max-w-[80vw] items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) void decide("reject");
          }}
        >
          <input
            autoFocus
            aria-label={`Rejection reason for ${name}`}
            className="uv-field h-9 min-h-9 min-w-0 flex-1 text-sm"
            placeholder="Reason for rejection"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <button
            type="submit"
            className="uv-btn-secondary h-9 min-h-9 px-3 text-sm text-destructive"
            disabled={disabled || !reason.trim()}
          >
            Reject
          </button>
          <button
            type="button"
            className="h-9 px-2 text-sm text-muted-foreground hover:text-foreground"
            onClick={() => {
              setRejecting(false);
              setReason("");
            }}
          >
            Cancel
          </button>
        </form>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
