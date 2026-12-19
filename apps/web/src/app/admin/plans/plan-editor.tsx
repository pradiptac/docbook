"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  RupeeInput,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from "@/components/forms/rupee-input";
import { humanizeEnum, humanizeMeterKey } from "@/lib/status";

type Plan = {
  id: string;
  code: string;
  name: string;
  audience: string;
  description: string | null;
  isDefaultFree: boolean;
  isPlaceholder: boolean;
  pricePaise: number | null;
  currency: string;
  billingInterval: string | null;
  features: Array<{
    featureKey: string;
    enabled: boolean;
    limitValue: number | null;
  }>;
};

export function PlanEditor({ plan }: { plan: Plan }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(plan.name);
  const [price, setPrice] = useState(() => paiseToRupeesInput(plan.pricePaise));
  const [isActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setError(null);
    setMessage(null);
    const pricePaise = rupeesInputToPaise(price);
    if (price.trim() !== "" && pricePaise == null) {
      setError("Enter the price in rupees, for example 499.");
      return;
    }
    const res = await fetch(
      `/api/v1/admin/plans/${encodeURIComponent(plan.id)}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          pricePaise,
          isActive,
        }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Save failed.");
      return;
    }
    setMessage("Saved.");
    startTransition(() => router.refresh());
  }

  return (
    <article className="uv-panel flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-heading text-xl font-medium">{plan.code}</h2>
          <p className="text-sm text-muted-foreground">
            {humanizeEnum(plan.audience)}
            {plan.isDefaultFree ? " · default free" : ""}
            {plan.isPlaceholder ? " · placeholder" : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            className="uv-field h-10"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Price
          <RupeeInput
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Free"
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary mt-auto h-10"
          disabled={pending}
          onClick={() => void save()}
        >
          Save
        </button>
      </div>
      <ul className="text-sm text-muted-foreground">
        {plan.features.map((f) => (
          <li key={f.featureKey}>
            {humanizeMeterKey(f.featureKey)}:{" "}
            {!f.enabled
              ? "off"
              : f.limitValue == null
                ? "unlimited"
                : `limit ${f.limitValue}`}
          </li>
        ))}
      </ul>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-success">{message}</p> : null}
    </article>
  );
}
