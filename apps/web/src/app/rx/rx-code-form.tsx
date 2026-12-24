"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";

export function RxCodeForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initial);
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (clean.length >= 6) router.push(`/rx/${clean}`);
      }}
    >
      <label className="sr-only" htmlFor="rx-code">
        Verify code
      </label>
      <input
        id="rx-code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Code beside the QR, e.g. K7QH3MZP2X"
        autoCapitalize="characters"
        className="h-11 flex-1 rounded-xl border border-input bg-background px-3 font-mono text-sm uppercase tracking-wider"
      />
      <button
        type="submit"
        className={buttonVariants({ variant: "brand" })}
        disabled={clean.length < 6}
      >
        Verify
      </button>
    </form>
  );
}
