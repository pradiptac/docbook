import Link from "next/link";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/verifications", label: "Verifications" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/specialities", label: "Specializations" },
  { href: "/admin/qualifications", label: "Qualifications" },
  { href: "/admin/departments", label: "Departments" },
  { href: "/admin/councils", label: "Councils" },
  { href: "/admin/languages", label: "Languages" },
  { href: "/admin/states", label: "States" },
  { href: "/admin/plans", label: "Plans" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/appointments", label: "Appointments" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/templates", label: "Templates" },
  { href: "/admin/dlt", label: "DLT SMS" },
  { href: "/admin/seo", label: "SEO" },
  { href: "/admin/tickets", label: "Tickets" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/jobs", label: "Jobs" },
  { href: "/admin/sandbox", label: "Sandbox" },
  { href: "/admin/audit", label: "Audit" },
] as const;

export function AdminNav({ current }: { current: string }) {
  return (
    <nav className="flex flex-wrap gap-2 text-sm">
      {LINKS.map((link) => {
        const active = current === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={
              active
                ? "rounded-lg bg-primary/10 px-3 py-1.5 font-medium text-primary"
                : "rounded-lg px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
