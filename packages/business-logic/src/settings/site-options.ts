import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "./service";

export type SiteOptions = {
  /** Medical icons next to the top menu links (CMS → General → Site options). */
  headerIcons: boolean;
};

export async function getSiteOptions(db: PrismaClient): Promise<SiteOptions> {
  const icons = await getSystemSetting(db, "site.header_icons");
  return { headerIcons: icons.value?.trim() !== "false" };
}
