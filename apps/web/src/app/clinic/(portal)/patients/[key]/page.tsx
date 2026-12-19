import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Phone } from "lucide-react";
import { prisma } from "@docbook/database";
import { getMemberClinic, registryPatient, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { StatusBadge } from "@/components/ui/status-badge";
import { UnlinkButton } from "./unlink";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

async function Content({ params }: { params: Promise<{ key: string }> }) {
  const { key: raw } = await params;
  const key = decodeURIComponent(raw);
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/patients");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/forbidden");
  const p = await registryPatient(prisma, ctx.me.user.id, key).catch(() => null);
  if (!p) notFound();
  const isOwner = ctx.roles.includes("CLINIC_OWNER") || ctx.roles.includes("SUPER_ADMIN");
  const seen = p.visits.filter((v) => v.status === "COMPLETED").length;

  return (
    <div className="flex flex-col gap-4">
      <Link href="/clinic/patients" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All patients
      </Link>
      <header className="uv-panel flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-lg font-semibold text-brand">
          {p.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">{p.name}</h1>
          <p className="text-sm text-muted-foreground">
            {seen} {seen === 1 ? "visit" : "visits"}{p.dob ? ` · born ${p.dob}` : ""}
          </p>
        </div>
        {p.phone ? (
          <a href={`tel:${p.phone}`} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm">
            <Phone className="size-4" aria-hidden /> {p.phone}
          </a>
        ) : null}
      </header>

      {p.aliases.length ? (
        <section className="uv-panel flex flex-col gap-1.5 p-4 text-sm">
          <h2 className="font-semibold">Merged records</h2>
          {p.aliases.map((a) => (
            <div key={a.key} className="flex items-center gap-2">
              <span className="flex-1">{a.name}</span>
              {isOwner ? <UnlinkButton aliasKey={a.key} /> : null}
            </div>
          ))}
        </section>
      ) : null}

      <section className="uv-panel overflow-x-auto p-0">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Visit history</h2>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-border">
            {p.visits.map((v) => (
              <tr key={v.id}>
                <td className="whitespace-nowrap px-4 py-2.5">{when(v.at)}</td>
                <td className="px-4 py-2.5">{v.doctor}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{v.branch ?? "—"}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{v.score != null ? `Rated ${v.score}/10` : ""}</td>
                <td className="px-4 py-2.5 text-right">
                  <StatusBadge status={v.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export default function RegistryPatientPage({ params }: { params: Promise<{ key: string }> }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
      <Content params={params} />
    </Suspense>
  );
}
