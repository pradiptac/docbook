"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  SETTINGS_SECTIONS,
  type SettingsSectionId,
} from "./settings-meta";

export function SettingsShell({
  section,
  children,
}: {
  section: SettingsSectionId;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const meta = SETTINGS_SECTIONS.find((s) => s.id === section)!;

  function go(next: SettingsSectionId) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("section", next);
    // Drop catalog/tab when leaving a section that used them.
    if (next !== "master-data" && next !== "localization") {
      params.delete("catalog");
    }
    if (
      next !== "templates" &&
      next !== "landing" &&
      next !== "sms" &&
      next !== "integrations"
    ) {
      params.delete("tab");
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="uv-fade-up flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Settings
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Platform configuration in one place. Secrets are masked; blank secret
          fields keep the stored value.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <nav
          aria-label="Settings sections"
          className="hidden flex-col gap-0.5 lg:flex"
        >
          {SETTINGS_SECTIONS.map((s) => {
            const active = s.id === section;
            return (
              <Link
                key={s.id}
                href={`/admin/settings?section=${s.id}`}
                className={`rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-foreground/5 font-medium text-foreground"
                    : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground"
                }`}
              >
                {s.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 lg:hidden">
            <span className="text-xs font-medium text-muted-foreground">
              Section
            </span>
            <select
              className="uv-input h-10"
              value={section}
              onChange={(e) => go(e.target.value as SettingsSectionId)}
            >
              {SETTINGS_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {meta.label}
            </h2>
            <p className="text-sm text-muted-foreground">{meta.description}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
