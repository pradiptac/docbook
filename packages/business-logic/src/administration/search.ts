import type { PrismaClient } from "@docbook/database";

export type AdminSearchKind = "doctor" | "clinic" | "user" | "problem" | "speciality" | "page" | "article" | "coupon" | "ticket";

export type AdminSearchHit = {
  kind: AdminSearchKind;
  id: string;
  title: string;
  detail: string;
  /** Where the record opens in the admin panel. */
  href: string;
};

export const ADMIN_SEARCH_MIN = 2;
const PER_KIND = 5;

const enc = encodeURIComponent;
const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
const nice = (status: string) => status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");

/**
 * Records for the admin search box (Ctrl+K). Names, contacts and status only:
 * nothing about anyone's health, and never the text of a support ticket.
 */
export async function adminSearch(db: PrismaClient, query: string): Promise<AdminSearchHit[]> {
  const q = query.trim().slice(0, 80);
  if (q.length < ADMIN_SEARCH_MIN) return [];
  // % and _ are wildcards in the database; here they are plain letters.
  const like = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const take = PER_KIND;

  const [doctors, clinics, users, concerns, specialities, pages, articles, coupons, tickets] = await Promise.all([
    db.doctorProfile.findMany({
      where: {
        OR: [
          { displayName: like },
          { slug: like },
          { registrationNumber: like },
          { user: { OR: [{ name: like }, { email: like }, { phone: { contains: q } }] } },
        ],
      },
      select: { id: true, displayName: true, slug: true, verificationStatus: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take,
    }),
    db.clinic.findMany({
      where: { OR: [{ name: like }, { legalName: like }, { slug: like }, { contactEmail: like }, { contactPhone: { contains: q } }] },
      select: { id: true, name: true, contactEmail: true, verificationStatus: true },
      orderBy: { createdAt: "desc" },
      take,
    }),
    db.user.findMany({
      where: { OR: [{ name: like }, { email: like }, { phone: { contains: q } }] },
      select: { id: true, name: true, email: true, phone: true },
      orderBy: { createdAt: "desc" },
      take,
    }),
    db.healthConcern.findMany({
      where: { OR: [{ name: like }, { hindiName: like }, { keywords: { has: q.toLowerCase() } }] },
      select: { id: true, name: true, speciality: { select: { name: true } } },
      orderBy: { name: "asc" },
      take,
    }),
    db.speciality.findMany({ where: { name: like }, select: { id: true, name: true }, orderBy: { name: "asc" }, take }),
    db.cmsPage.findMany({
      where: { OR: [{ title: like }, { slug: like }] },
      select: { id: true, title: true, slug: true, status: true },
      orderBy: { updatedAt: "desc" },
      take,
    }),
    db.healthArticle.findMany({
      where: { OR: [{ title: like }, { slug: like }] },
      select: { id: true, title: true, status: true },
      orderBy: { updatedAt: "desc" },
      take,
    }),
    db.coupon.findMany({
      where: { OR: [{ code: like }, { description: like }] },
      select: { id: true, code: true, description: true },
      orderBy: { createdAt: "desc" },
      take,
    }),
    db.supportTicket.findMany({
      where: { OR: [{ subject: like }, { email: like }] },
      select: { id: true, subject: true, status: true },
      orderBy: { createdAt: "desc" },
      take,
    }),
  ]);

  return [
    ...doctors.map((d) => ({
      kind: "doctor" as const,
      id: d.id,
      title: d.displayName || d.user.name || d.slug,
      detail: joined(nice(d.verificationStatus), d.user.email),
      href: `/admin/doctors/${enc(d.id)}`,
    })),
    ...clinics.map((c) => ({
      kind: "clinic" as const,
      id: c.id,
      title: c.name,
      detail: joined(nice(c.verificationStatus), c.contactEmail),
      href: `/admin/clinics/${enc(c.id)}`,
    })),
    ...users.map((u) => ({
      kind: "user" as const,
      id: u.id,
      title: u.name || u.email,
      detail: joined(u.email, u.phone),
      href: `/admin/users?q=${enc(u.email)}`,
    })),
    ...concerns.map((c) => ({
      kind: "problem" as const,
      id: c.id,
      title: c.name,
      detail: joined("Name, keywords and body areas", c.speciality.name),
      href: `/admin/health-concerns?q=${enc(c.name)}`,
    })),
    ...[...specialities.map((s) => ({ id: s.id, name: s.name })), ...concerns.map((c) => ({ id: `price-${c.id}`, name: c.name }))]
      .slice(0, take)
      .map((s) => ({
        kind: "speciality" as const,
        id: s.id,
        title: s.name,
        detail: "Instant consult price",
        href: `/admin/consults?q=${enc(s.name)}`,
      })),
    ...pages.map((p) => ({
      kind: "page" as const,
      id: p.id,
      title: p.title,
      detail: joined(nice(p.status), "opens in the page builder"),
      href: `/cms-builder/${enc(p.slug)}`,
    })),
    ...articles.map((a) => ({
      kind: "article" as const,
      id: a.id,
      title: a.title,
      detail: nice(a.status),
      href: `/admin/articles/${enc(a.id)}`,
    })),
    ...coupons.map((c) => ({
      kind: "coupon" as const,
      id: c.id,
      title: c.code,
      detail: c.description ?? "Coupon",
      href: "/admin/coupons",
    })),
    ...tickets.map((t) => ({
      kind: "ticket" as const,
      id: t.id,
      title: t.subject,
      detail: nice(t.status),
      href: `/admin/tickets?q=${enc(t.subject)}`,
    })),
  ];
}
