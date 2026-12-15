import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPublicBranchLobby } from "@docbook/business-logic";

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export default async function LobbyPage({
  params,
  searchParams,
}: {
  params: Promise<{ clinicSlug: string; branchSlug: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  await connection();
  const { clinicSlug, branchSlug } = await params;
  const sp = await searchParams;

  let data;
  try {
    data = await getPublicBranchLobby(
      prisma,
      clinicSlug,
      branchSlug,
      sp.date,
    );
  } catch {
    notFound();
  }

  const active = data.results.filter((r) =>
    ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(r.status),
  );
  const nowServing = active.find((r) => r.status === "IN_CONSULTATION");
  const waiting = active.filter((r) => r.status !== "IN_CONSULTATION");

  return (
    <div className="min-h-full bg-gradient-to-b from-[oklch(0.97_0.02_175)] to-background px-6 py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium tracking-wide text-primary uppercase">
            {data.clinic.name}
          </p>
          <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            {data.branch.name}
          </h1>
          <p className="text-muted-foreground">
            {data.branch.city}, {data.branch.state} · {data.date} IST
          </p>
        </header>

        <section className="uv-panel flex flex-col gap-3 p-6">
          <h2 className="font-heading text-xl font-medium">Now serving</h2>
          {nowServing ? (
            <p className="font-heading text-5xl font-semibold tracking-tight">
              {nowServing.tokenNumber != null
                ? `#${nowServing.tokenNumber}`
                : "—"}{" "}
              <span className="text-2xl font-normal text-muted-foreground">
                · {nowServing.doctorName}
              </span>
            </p>
          ) : (
            <p className="text-muted-foreground">No consult in progress.</p>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-xl font-medium">Waiting</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {waiting.length === 0 ? (
              <li className="text-sm text-muted-foreground">Queue is clear.</li>
            ) : (
              waiting.map((r) => (
                <li
                  key={r.id}
                  className="uv-panel flex items-baseline justify-between gap-3 p-4"
                >
                  <span className="font-heading text-2xl font-semibold">
                    {r.tokenNumber != null ? `#${r.tokenNumber}` : "—"}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {r.doctorName} · {formatIst(r.startsAt)} · {r.status}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>

        <p className="text-xs text-muted-foreground">
          Auto-refresh the page for live updates. Patient names are not shown.
        </p>
      </div>
    </div>
  );
}
