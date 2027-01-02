import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CircleCheck, DatabaseBackup, FlaskConical, TriangleAlert, type LucideIcon } from "lucide-react";
import { prisma } from "@docbook/database";
import { BACKUP_LATE_HOURS, backupOverview, requireRoles } from "@docbook/business-logic";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { formatDateTime } from "@/lib/format-ist";
import { getCurrentUserContext } from "@/lib/session";

export const metadata = { title: "Backups" };

const COLUMNS: DataListColumn[] = [
  { id: "at", header: "When" },
  { id: "kind", header: "Kind" },
  { id: "result", header: "Result" },
  { id: "size", header: "Size", align: "right" },
  { id: "file", header: "File" },
  { id: "note", header: "Note" },
];
const KIND: Record<string, string> = {
  daily: "Daily",
  manual: "By hand",
  deploy: "Before an update",
  "before-restore": "Before a restore",
  files: "Uploaded files",
  verify: "Test restore",
  restore: "Restore",
};
const size = (b: number | null) =>
  b == null ? null : b < 1_048_576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1_048_576).toFixed(1)} MB`;

function Tile({
  icon: Icon,
  tone,
  label,
  value,
  sub,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  sub: string | null;
}) {
  return (
    <div className="uv-panel flex items-start gap-3 p-4">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold">{value}</p>
        {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
      </div>
    </div>
  );
}

const good = "bg-hue-mint-soft text-hue-mint";
const bad = "bg-hue-rose-soft text-hue-rose";
const calm = "bg-hue-sky-soft text-hue-sky";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/backups");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const o = await backupOverview(prisma);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${calm}`}>
          <DatabaseBackup className="size-5" aria-hidden />
        </span>
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Backups</h1>
          <p className="text-sm text-muted-foreground">
            One every day after 2 am, one before every update, and a test restore every Sunday.
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {o.state === "ok" ? (
          <Tile icon={CircleCheck} tone={good} label="Status" value="Up to date" sub={null} />
        ) : o.state === "late" ? (
          <Tile
            icon={TriangleAlert}
            tone={bad}
            label="Status"
            value={`No good backup in ${BACKUP_LATE_HOURS} hours`}
            sub="On the server, run: docker logs docbook-backup"
          />
        ) : (
          <Tile
            icon={DatabaseBackup}
            tone={calm}
            label="Status"
            value="No backup yet"
            sub="Backups start with scripts/deploy.sh on the server."
          />
        )}
        <Tile
          icon={DatabaseBackup}
          tone={calm}
          label="Last good backup"
          value={o.lastGood ? formatDateTime(o.lastGood.at) : "–"}
          sub={o.lastGood ? [KIND[o.lastGood.kind], size(o.lastGood.bytes)].filter(Boolean).join(", ") : null}
        />
        <Tile
          icon={FlaskConical}
          tone={o.lastTest ? (o.lastTest.ok ? good : bad) : calm}
          label="Last test restore"
          value={o.lastTest ? (o.lastTest.ok ? "Worked" : "Failed") : "Not yet"}
          sub={o.lastTest ? formatDateTime(o.lastTest.at) : "Every Sunday, into a spare database"}
        />
      </div>

      <DataList
        listId="admin-backups"
        label="Backups"
        columns={COLUMNS}
        rows={o.runs.map((r) => ({
          id: r.id,
          cells: {
            at: { v: formatDateTime(r.at), sort: Date.parse(r.at) },
            kind: { v: KIND[r.kind] ?? r.kind },
            result: {
              v: r.ok ? "Worked" : "Failed",
              node: (
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${r.ok ? good : bad}`}>{r.ok ? "Worked" : "Failed"}</span>
              ),
            },
            size: { v: size(r.bytes), sort: r.bytes ?? 0 },
            file: { v: r.file },
            note: { v: r.message },
          },
        }))}
      />
      <p className="text-sm text-muted-foreground">
        Backups are kept on the server, next to the DoctorX folder, and can only be put back there: <code>scripts/restore.sh</code>. Keep a
        copy on another computer too.
      </p>
    </div>
  );
}

export default function AdminBackupsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
