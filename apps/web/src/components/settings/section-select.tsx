"use client";

import { useRouter } from "next/navigation";

export function SectionSelect({
  basePath,
  value,
  options,
  extraQuery,
}: {
  basePath: string;
  value: string;
  options: { id: string; label: string }[];
  extraQuery?: Record<string, string>;
}) {
  const router = useRouter();
  return (
    <label className="flex flex-col gap-1.5 lg:hidden">
      <span className="text-xs text-muted-foreground">Section</span>
      <select
        className="uv-input h-10"
        value={value}
        onChange={(e) => {
          const params = new URLSearchParams(extraQuery ?? {});
          params.set("section", e.target.value);
          router.push(`${basePath}?${params.toString()}`);
        }}
      >
        {options.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
