import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Four-colour Play triangle. */
export function GooglePlayLogo({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      <path fill="#4285F4" d="M3.6 1.8 13.8 12 3.6 22.2c-.3-.2-.5-.6-.5-1V2.8c0-.4.2-.8.5-1Z" />
      <path fill="#34A853" d="M3.6 1.8c.3-.2.8-.2 1.2 0l12.1 7.1L13.8 12 3.6 1.8Z" />
      <path fill="#EA4335" d="m13.8 12 3.1 3.1-12.1 7.1c-.4.2-.9.2-1.2 0L13.8 12Z" />
      <path fill="#FBBC04" d="m16.9 8.9 3.5 2c.8.5.8 1.7 0 2.2l-3.5 2-3.1-3.1 3.1-3.1Z" />
    </svg>
  );
}

export function AppleLogo({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.2 3.09 3.79 3.04 1.52-.07 2.09-.99 3.93-.99 1.84 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.15-3.68 1.09-4.61 1.09Zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.67.8-3.53 1.82-.78.9-1.46 2.34-1.27 3.71 1.33.1 2.71-.69 3.55-1.7Z" />
    </svg>
  );
}

type Size = "md" | "sm";

function StoreButton({
  href,
  kicker,
  store,
  logo,
  size,
  onClick,
}: {
  href: string;
  kicker: string;
  store: string;
  logo: ReactNode;
  size: Size;
  onClick?: () => void;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className={cn(
        "group relative isolate inline-flex shrink-0 items-center overflow-hidden rounded-[14px] bg-[linear-gradient(180deg,#232827,#0b0e0d)] text-white shadow-[0_8px_20px_-10px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.12)] ring-1 ring-white/10 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-12px_rgb(15_60_55/0.7),inset_0_1px_0_rgb(255_255_255/0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        size === "md" ? "h-[52px] gap-3 pl-3.5 pr-5" : "h-11 gap-2.5 pl-3 pr-4",
      )}
    >
      {/* soft shine that sweeps across on hover */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -left-1/2 -z-10 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent opacity-0 transition-[left,opacity] duration-700 group-hover:left-full group-hover:opacity-100 motion-reduce:hidden"
      />
      {logo}
      <span className="flex flex-col whitespace-nowrap text-left leading-none">
        <span className={cn("tracking-wide text-white/70", size === "md" ? "text-[10.5px]" : "text-[10px]")}>{kicker}</span>
        <span className={cn("mt-1 font-semibold tracking-[-0.01em]", size === "md" ? "text-[17px]" : "text-[15px]")}>{store}</span>
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Google Play and App Store download buttons; each shows only when its link is set. */
export function AppStoreButtons({
  playStoreUrl,
  appStoreUrl,
  size = "md",
  className,
  onClick,
}: {
  playStoreUrl?: string | null;
  appStoreUrl?: string | null;
  size?: Size;
  className?: string;
  onClick?: () => void;
}) {
  if (!playStoreUrl && !appStoreUrl) return null;
  const logo = size === "md" ? "size-7" : "size-6";
  return (
    <div className={cn("flex flex-wrap gap-2.5", className)}>
      {playStoreUrl ? (
        <StoreButton href={playStoreUrl} kicker="GET IT ON" store="Google Play" size={size} onClick={onClick} logo={<GooglePlayLogo className={logo} />} />
      ) : null}
      {appStoreUrl ? (
        <StoreButton href={appStoreUrl} kicker="Download on the" store="App Store" size={size} onClick={onClick} logo={<AppleLogo className={cn(logo, "-mt-0.5")} />} />
      ) : null}
    </div>
  );
}
