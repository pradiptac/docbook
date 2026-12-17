"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type LabOrder = {
  id: string;
  status: string;
  patientUserId: string;
  tests: unknown;
  notes: string | null;
  createdAt: string;
};

export function LabClient({ initialOrders }: { initialOrders: LabOrder[] }) {
  const router = useRouter();
  const [patientUserId, setPatientUserId] = useState("");
  const [testCode, setTestCode] = useState("CBC");
  const [testName, setTestName] = useState("Complete blood count");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createOrder(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/clinics/me/lab-orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientUserId,
          tests: [{ code: testCode, name: testName }],
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Could not create order");
      setPatientUserId("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={(e) => void createOrder(e)}>
        <h2 className="font-heading text-lg font-medium">New lab order</h2>
        <label className="flex flex-col gap-1 text-sm">
          Patient user id
          <input
            required
            className="uv-field"
            value={patientUserId}
            onChange={(e) => setPatientUserId(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Test code
          <input
            required
            className="uv-field"
            value={testCode}
            onChange={(e) => setTestCode(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Test name
          <input
            required
            className="uv-field"
            value={testName}
            onChange={(e) => setTestName(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="uv-btn-primary h-10 w-fit disabled:opacity-50"
          disabled={pending}
        >
          {pending ? "Saving…" : "Create order"}
        </button>
      </form>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {initialOrders.length === 0 ? (
          <li className="text-sm text-muted-foreground">No lab orders.</li>
        ) : (
          initialOrders.map((order) => (
            <li key={order.id} className="uv-panel p-4 text-sm">
              <p className="font-medium">
                {order.status} · patient {order.patientUserId.slice(0, 8)}…
              </p>
              <p className="text-muted-foreground">
                {new Date(order.createdAt).toLocaleString("en-IN")}
              </p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
