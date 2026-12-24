import type { Metadata } from "next";
import { ScanLine } from "lucide-react";
import { PublicPage } from "@/components/discovery/public-page";
import { RxCodeForm } from "./rx-code-form";

export const metadata: Metadata = {
  title: "Verify a prescription",
  description:
    "Pharmacists: check that a prescription is genuine and is the latest version.",
  alternates: { canonical: "/rx" },
};

export default function RxHomePage() {
  return (
    <PublicPage>
      <section className="mx-auto flex max-w-xl flex-col gap-5 py-10">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
            <ScanLine className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">Verify a prescription</h1>
            <p className="text-sm text-muted-foreground">
              Scan the QR on the prescription, or type the code printed beside
              it. You&apos;ll see the doctor, the medicines and whether this is
              the latest version.
            </p>
          </div>
        </div>
        <RxCodeForm />
      </section>
    </PublicPage>
  );
}
