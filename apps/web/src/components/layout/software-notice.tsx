import {
  APP_COMMIT,
  APP_VERSION,
  SOFTWARE_COPYRIGHT_YEAR,
  SOFTWARE_VENDOR,
  SOFTWARE_VENDOR_URL,
  formatAppVersion,
} from "@/lib/app-version";

const TONE = {
  marketing: {
    copy: "text-xs leading-relaxed text-muted-foreground",
    link: "rounded-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950",
    version: "text-muted-foreground",
  },
  app: {
    copy: "text-xs leading-relaxed text-muted-foreground",
    link: "rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    version: "text-muted-foreground/80",
  },
} as const;

/**
 * One-line copyright + version notice shared by the public site footer
 * and the app shells. Hovering the version shows the deployed commit.
 */
export function SoftwareNotice({
  tone = "marketing",
}: {
  tone?: keyof typeof TONE;
}) {
  const styles = TONE[tone];
  return (
    <p className={`min-w-0 ${styles.copy}`}>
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
      <span aria-hidden className={styles.version}>
        {" "}
        ·{" "}
      </span>
      <span
        className={`whitespace-nowrap tabular-nums ${styles.version}`}
        title={APP_COMMIT ? `Build ${APP_COMMIT}` : undefined}
      >
        {formatAppVersion(APP_VERSION)}
      </span>
    </p>
  );
}
