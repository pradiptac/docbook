export function slugifyClinicName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "clinic";
}

export function withSlugSuffix(base: string, suffix: string): string {
  return `${base}-${suffix}`.slice(0, 80);
}
