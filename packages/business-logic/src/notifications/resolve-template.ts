import type { PrismaClient } from "@docbook/database";
import { getNotificationTemplate } from "../cms/service";

export type ResolvedEmailTemplate = {
  subject: string;
  text: string;
  html?: string;
  source: "db" | "code";
};

/** Simple {{var}} interpolation for CMS templates. */
export function applyTemplateVars(
  source: string,
  vars: Record<string, string>,
): string {
  return source.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    return vars[key] ?? "";
  });
}

export async function resolveEmailTemplate(
  db: PrismaClient,
  key: string,
  vars: Record<string, string>,
  fallback: { subject: string; text: string; html?: string },
): Promise<ResolvedEmailTemplate> {
  const row = await getNotificationTemplate(db, key, "EMAIL").catch(() => null);
  if (!row) {
    return { ...fallback, source: "code" };
  }
  return {
    subject: applyTemplateVars(row.subject, vars),
    text: applyTemplateVars(row.bodyText, vars),
    html: row.bodyHtml
      ? applyTemplateVars(row.bodyHtml, vars)
      : fallback.html,
    source: "db",
  };
}
