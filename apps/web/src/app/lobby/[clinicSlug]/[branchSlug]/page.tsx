import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPublicBranchLobby } from "@docbook/business-logic";
import { LobbyBoard } from "./lobby-board";

export const metadata: Metadata = { title: "Waiting room", robots: { index: false, follow: false } };

export default function LobbyPage({
  params,
  searchParams,
}: {
  params: Promise<{ clinicSlug: string; branchSlug: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <p className="px-6 py-10 text-muted-foreground">Loading lobby…</p>
      }
    >
      <LobbyContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function LobbyContent({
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
    data = await getPublicBranchLobby(prisma, clinicSlug, branchSlug, sp.date);
  } catch {
    notFound();
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-[oklch(0.97_0.02_175)] to-background px-6 py-10">
      <LobbyBoard
        clinicSlug={clinicSlug}
        branchSlug={branchSlug}
        date={sp.date}
        initial={data}
      />
    </div>
  );
}
