import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { prisma } from "@docbook/database";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = siteUrl();

  const [doctors, clinics] = await Promise.all([
    prisma.doctorProfile.findMany({
      where: { verificationStatus: "APPROVED" },
      select: { slug: true, updatedAt: true },
      take: 5000,
    }),
    prisma.clinic.findMany({
      where: { verificationStatus: "APPROVED" },
      select: { slug: true, updatedAt: true },
      take: 5000,
    }),
  ]);

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/search`, changeFrequency: "daily", priority: 0.9 },
  ];

  return [
    ...staticEntries,
    ...doctors.map((d) => ({
      url: `${base}/doctor/${d.slug}`,
      lastModified: d.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...clinics.map((c) => ({
      url: `${base}/clinic/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
