"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, Palette } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/locale-provider";
import { COLOR_THEMES } from "@/lib/color-themes";
import { useTheme } from "./theme-provider";

/** Seven colour-theme swatches with names; the selected one is ringed. */
export function ColorThemePicker({
  signedIn = false,
  className,
}: {
  /** Also save the choice on the account (signed-in users only). */
  signedIn?: boolean;
  className?: string;
}) {
  const { colorTheme, setColorTheme } = useTheme();
  const t = useT();
  return (
    <ul
      role="radiogroup"
      aria-label={t("theme.colourTitle")}
      className={cn("grid max-w-[40rem] grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2", className)}
    >
      {COLOR_THEMES.map((option) => {
        const selected = option.id === colorTheme;
        return (
          <li key={option.id} className="min-w-0">
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setColorTheme(option.id, { save: signedIn })}
              className={cn(
                "db-press flex w-full min-w-0 items-center gap-2 rounded-[12px] border px-2 py-1.5 text-start transition-colors",
                selected
                  ? "border-brand bg-brand-soft ring-1 ring-brand"
                  : "border-border bg-card hover:bg-foreground/6",
              )}
            >
              <span
                aria-hidden
                className="relative flex size-7 shrink-0 overflow-hidden rounded-full border border-border"
                style={{ background: option.swatch[0] }}
              >
                <span
                  className="absolute right-0 bottom-0 size-4 rounded-tl-full"
                  style={{ background: option.swatch[1] }}
                />
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 text-xs leading-tight break-words",
                  selected ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {t(option.labelKey)}
              </span>
              {selected ? (
                <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ThemeSwitcher({ className, signedIn = false }: { className?: string; signedIn?: boolean }) {
  const { theme, setTheme, themes } = useTheme();
  const t = useT();
  const labels: Record<string, { label: string; description: string }> = {
    "docbook-teal": {
      label: t("theme.teal"),
      description: t("theme.tealDesc"),
    },
    "astryx-mono": {
      label: t("theme.mono"),
      description: t("theme.monoDesc"),
    },
    "clinical-indigo": {
      label: t("theme.indigo"),
      description: t("theme.indigoDesc"),
    },
    "warm-sage": {
      label: t("theme.sage"),
      description: t("theme.sageDesc"),
    },
    "docbook-dark": {
      label: t("theme.dark"),
      description: t("theme.darkDesc"),
    },
  };

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={t("theme.change")}
        className={cn(
          "db-press inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-foreground/6 hover:text-foreground data-[popup-open]:bg-foreground/6 data-[popup-open]:text-foreground",
          className,
        )}
      >
        <Palette className="size-4" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Popover.Popup className="db-popover w-80 origin-[var(--transform-origin)] rounded-[12px] border border-border bg-popover p-1.5 text-popover-foreground shadow-[var(--shadow-med)] outline-none">
            <Popover.Title className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
              {t("theme.colourTitle")}
            </Popover.Title>
            <ColorThemePicker signedIn={signedIn} className="px-1 pb-1" />
            <p className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground">
              {t("theme.title")}
            </p>
            <ul role="radiogroup" aria-label={t("theme.title")} className="flex flex-col gap-0.5">
              {themes.map((option) => {
                const selected = option.id === theme;
                const copy = labels[option.id] ?? {
                  label: option.label,
                  description: option.description,
                };
                return (
                  <li key={option.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTheme(option.id)}
                      className={cn(
                        "db-press flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left text-sm hover:bg-foreground/6",
                        selected && "bg-foreground/6",
                      )}
                    >
                      <span
                        data-theme={option.id}
                        aria-hidden
                        className="relative flex size-7 shrink-0 overflow-hidden rounded-full border border-border bg-cream"
                      >
                        <span className="absolute inset-y-0 left-0 w-1/2 bg-brand" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium text-foreground">{copy.label}</span>
                        <span className="text-xs text-muted-foreground">
                          {copy.description}
                        </span>
                      </span>
                      {selected ? (
                        <Check
                          className="size-4 shrink-0 scale-100 text-foreground transition-transform duration-150 ease-[var(--ease-entrance)]"
                          aria-hidden
                          style={{ animation: "db-fade-in-rise 150ms var(--ease-entrance) backwards" }}
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
