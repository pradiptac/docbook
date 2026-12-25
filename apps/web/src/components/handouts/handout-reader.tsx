"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import type { PatientHandout } from "@docbook/business-logic";
import { HandoutBlocks } from "./handout-blocks";
import { formatDateKey } from "@/lib/format-ist";
import { ReadAloud } from "@/components/accessibility/read-aloud";

/** Plan F3: a leaflet with an English/Hindi switch and a print button. */
export function HandoutReader({
  h,
  initialLang,
}: {
  h: PatientHandout;
  initialLang: "en" | "hi";
}) {
  const [lang, setLang] = useState<"en" | "hi">(h.hi ? initialLang : "en");
  const blocks = lang === "hi" && h.hi ? h.hi : h.en;
  return (
    <article className="uv-panel flex flex-col gap-4 p-5 sm:p-6 print:border-0 print:p-0 print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {h.hi ? (
          <div
            className="flex gap-1 rounded-full bg-muted p-1"
            role="tablist"
            aria-label="Language"
          >
            {(["en", "hi"] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={lang === l}
                onClick={() => setLang(l)}
                className={`h-8 rounded-full px-4 text-sm transition-colors ${lang === l ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                {l === "en" ? "English" : "हिन्दी"}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">English only</span>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className="uv-btn-secondary h-9 px-4 text-sm"
        >
          <Printer className="size-4" aria-hidden /> Print
        </button>
      </div>
      <header className="flex flex-col gap-1 border-b border-border pb-3">
        <h1
          className="font-heading text-2xl font-semibold tracking-tight"
          lang={lang}
        >
          {lang === "hi" && h.titleHi ? h.titleHi : h.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          From {h.doctorName} · visit on {formatDateKey(h.visitOn.slice(0, 10))}
          {h.forName ? ` · for ${h.forName}` : ""}
        </p>
      </header>
      {/* Plan H2: read the leaflet aloud in the language shown. */}
      <ReadAloud
        key={lang}
        lang={lang}
        text={[lang === "hi" && h.titleHi ? h.titleHi : h.title, ...blocks.map((b) => b.text)]}
      />
      <HandoutBlocks blocks={blocks} lang={lang} />
      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        {lang === "hi"
          ? "यह सामान्य सलाह है। आपके डॉक्टर ने जो बताया है, वही सबसे पहले मानें।"
          : "General advice. What your doctor told you for your own case comes first."}
      </p>
    </article>
  );
}
