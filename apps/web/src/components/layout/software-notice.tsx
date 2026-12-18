import {
  APP_VERSION,
  SOFTWARE_COPYRIGHT_YEAR,
  SOFTWARE_VENDOR,
  SOFTWARE_VENDOR_URL,
  formatAppVersion,
} from "@/lib/app-version";

const TONE = {
  marketing: {
    copy: "text-xs leading-relaxed text-neutral-500",
    link: "rounded-sm text-neutral-600 underline-offset-4 transition-colors hover:text-neutral-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950",
    version: "text-[11px] leading-none text-neutral-500",
  },
  app: {
    copy: "text-xs leading-relaxed text-muted-foreground",
    link: "rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    version: "text-[11px] leading-none text-muted-foreground",
  },
} as const;

/**
 * Compact version + copyright block shared by the public site footer
 * and the admin shell. Version stays smaller than the copyright line.
 */
export function SoftwareNotice({
  tone = "marketing",
}: {
  tone?: keyof typeof TONE;
}) {
  const styles = TONE[tone];
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className={styles.copy}>
        © {SOFTWARE_COPYRIGHT_YEAR}{" "}
        <a
          href={SOFTWARE_VENDOR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.link}
        >
          {SOFTWARE_VENDOR}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        . All rights reserved.
      </p>
      <p className={styles.version}>{formatAppVersion(APP_VERSION)}</p>
    </div>
  );
}
