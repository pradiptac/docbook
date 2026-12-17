"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Item = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  quantityOnHand: number;
  reorderLevel: number;
  lowStock?: boolean;
};

export function InventoryClient({ initialItems }: { initialItems: Item[] }) {
  const router = useRouter();
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [qty, setQty] = useState("0");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upsert(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/clinics/me/inventory", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sku,
          name,
          quantityOnHand: Number(qty) || 0,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Save failed");
      setSku("");
      setName("");
      setQty("0");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={(e) => void upsert(e)}>
        <h2 className="font-heading text-lg font-medium">Add / update item</h2>
        <label className="flex flex-col gap-1 text-sm">
          SKU
          <input
            required
            className="uv-field"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            required
            className="uv-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Quantity on hand
          <input
            type="number"
            min={0}
            className="uv-field"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="uv-btn-primary h-10 w-fit disabled:opacity-50"
          disabled={pending}
        >
          {pending ? "Saving…" : "Save item"}
        </button>
      </form>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {initialItems.length === 0 ? (
          <li className="text-sm text-muted-foreground">No inventory items.</li>
        ) : (
          initialItems.map((item) => (
            <li key={item.id} className="uv-panel p-4 text-sm">
              <p className="font-medium">
                {item.name}{" "}
                <span className="text-muted-foreground">({item.sku})</span>
              </p>
              <p className="text-muted-foreground">
                {item.quantityOnHand} {item.unit}
                {item.lowStock ? " · low stock" : ""}
              </p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
