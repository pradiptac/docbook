import {
  FilePenLine,
  LayoutTemplate,
  ListChecks,
  Pill,
  Repeat,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import type { RxReport } from "@docbook/business-logic";
import { MiniBars, StatCard } from "@/components/engagement/stat-card";

const pct = (n: number, total: number) =>
  total ? Math.round((n / total) * 100) : 0;

/** Prescription numbers for a doctor or a clinic: volume, medicines, templates and safety overrides. */
export function RxReportView({
  report,
  showDoctors = false,
}: {
  report: RxReport;
  showDoctors?: boolean;
}) {
  const r = report;
  const known =
    r.startedFrom.template + r.startedFrom.repeat + r.startedFrom.blank;
  const maxMed = Math.max(1, ...r.topMedicines.map((m) => m.count));
  const parts = [
    {
      key: "template",
      label: "Template",
      n: r.startedFrom.template,
      bar: "bg-hue-lavender",
      dot: "bg-hue-lavender",
    },
    {
      key: "repeat",
      label: "Repeat last",
      n: r.startedFrom.repeat,
      bar: "bg-hue-sky",
      dot: "bg-hue-sky",
    },
    {
      key: "blank",
      label: "Written fresh",
      n: r.startedFrom.blank,
      bar: "bg-hue-mint",
      dot: "bg-hue-mint",
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Prescriptions"
          value={r.total}
          icon={FilePenLine}
          tone="teal"
          hint={`last ${r.days} days`}
        />
        <StatCard
          label="Medicines per prescription"
          value={r.avgMedicines}
          icon={Pill}
          tone="peach"
          hint={r.revised ? `${r.revised} revised after signing` : undefined}
        />
        <StatCard
          label="Started from a template"
          value={known ? `${pct(r.startedFrom.template, known)}%` : "—"}
          icon={LayoutTemplate}
          tone="lavender"
          hint={
            known
              ? `${pct(r.startedFrom.repeat, known)}% repeat last`
              : "Not recorded yet"
          }
        />
        <StatCard
          label="Safety warnings overridden"
          value={r.safetyOverrides}
          icon={ShieldAlert}
          tone="amber"
          hint={
            r.total
              ? `${pct(r.safetyOverrides, r.total)}% of prescriptions`
              : undefined
          }
        />
      </div>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Prescriptions per day</h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {r.total} in total
          </span>
        </div>
        <MiniBars data={r.perDay} label="Prescriptions" />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Pill className="size-4 text-hue-peach" aria-hidden />
            Most-used medicines
          </h2>
          {r.topMedicines.length ? (
            <ol className="flex flex-col gap-2.5">
              {r.topMedicines.map((m) => (
                <li key={m.name} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{m.name}</span>
                      {m.generic &&
                      m.generic.toLowerCase() !== m.name.toLowerCase() ? (
                        <span className="text-muted-foreground">
                          {" "}
                          · {m.generic}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {m.count}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-hue-peach"
                      style={{ width: `${(m.count / maxMed) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">
              No prescriptions in this period.
            </p>
          )}
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Repeat className="size-4 text-hue-sky" aria-hidden />
            How prescriptions were started
          </h2>
          {known ? (
            <>
              <div
                className="flex h-3 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label="How prescriptions were started"
              >
                {parts.map((p) =>
                  p.n ? (
                    <div
                      key={p.key}
                      className={p.bar}
                      style={{ width: `${pct(p.n, known)}%` }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="flex flex-col gap-1.5 text-sm">
                {parts.map((p) => (
                  <li
                    key={p.key}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`size-2.5 rounded-full ${p.dot}`}
                        aria-hidden
                      />
                      {p.label}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {p.n} · {pct(p.n, known)}%
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Recorded for prescriptions signed from now on.
            </p>
          )}
          {r.startedFrom.unknown && known ? (
            <p className="text-xs text-muted-foreground">
              {r.startedFrom.unknown} older ones were not recorded.
            </p>
          ) : null}
          {r.topTemplates.length ? (
            <div className="flex flex-col gap-1.5 border-t border-border pt-3">
              <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <ListChecks
                  className="size-3.5 text-hue-lavender"
                  aria-hidden
                />
                Templates used most
              </h3>
              <ul className="flex flex-wrap gap-1.5">
                {r.topTemplates.map((t) => (
                  <li
                    key={t.name}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full bg-hue-lavender-soft px-2.5 text-xs font-medium text-hue-lavender"
                  >
                    {t.name}
                    <span className="tabular-nums opacity-80">{t.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      {showDoctors && r.byDoctor.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Stethoscope className="size-4 text-hue-teal" aria-hidden />
            By doctor
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[26rem] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Doctor</th>
                  <th className="py-2 pr-3 text-right font-medium">
                    Prescriptions
                  </th>
                  <th className="py-2 pr-3 text-right font-medium">
                    Medicines each
                  </th>
                  <th className="py-2 text-right font-medium">From template</th>
                </tr>
              </thead>
              <tbody>
                {r.byDoctor.map((d) => (
                  <tr
                    key={d.doctorProfileId}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="py-2 pr-3 font-medium">{d.name}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {d.total}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {d.avgMedicines}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {d.templateShare}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
