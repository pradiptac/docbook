import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listCouponsAdmin, listSpecialities, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { CouponManager } from "./coupon-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/coupons");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [coupons, specialities, doctors] = await Promise.all([
    listCouponsAdmin(prisma),
    listSpecialities(prisma),
    prisma.doctorProfile.findMany({
      select: { id: true, slug: true, displayName: true, user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
      take: 1000,
    }),
  ]);
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Plans and offers</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Coupons</h1>
        <p className="max-w-2xl text-muted-foreground">
          Discount codes patients enter at checkout for appointments and online consults. The platform funds the
          discount; doctors are paid on the full fee.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <CouponManager
          initial={coupons}
          specialities={specialities.map((s) => ({ id: s.id, label: s.name }))}
          doctors={doctors.map((d) => ({ id: d.id, label: d.displayName || d.user.name, hint: d.slug }))}
        />
      </section>
    </>
  );
}

export default function AdminCouponsPage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
