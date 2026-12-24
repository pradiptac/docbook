"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Languages } from "lucide-react";

const OPTIONS: { value: string; label: string }[] = [
  { value: "en", label: "English only" },
  { value: "hi", label: "हिन्दी · Hindi" },
  { value: "bn", label: "বাংলা · Bengali" },
  { value: "mr", label: "मराठी · Marathi" },
  { value: "gu", label: "ગુજરાતી · Gujarati" },
  { value: "pa", label: "ਪੰਜਾਬੀ · Punjabi" },
  { value: "ta", label: "தமிழ் · Tamil" },
  { value: "te", label: "తెలుగు · Telugu" },
  { value: "kn", label: "ಕನ್ನಡ · Kannada" },
  { value: "ml", label: "മലയാളം · Malayalam" },
];

/** Choose the language for "how to take" lines on the patient's prescription. */
export function RxLanguagePicker({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
      <span className="flex size-7 items-center justify-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
        <Languages className="size-3.5" aria-hidden />
      </span>
      Instructions in
      <select
        className="uv-input h-8 w-auto py-0 text-xs text-foreground"
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          next.set("rxlang", e.target.value);
          router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        }}
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
