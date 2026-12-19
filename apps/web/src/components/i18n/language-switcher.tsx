"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Languages } from "lucide-react";
import { LOCALE_LABELS, LOCALES, type Locale } from "@docbook/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-provider";

/**
 * Language picker: a compact pill in headers, a full-width field in settings.
 * Each option shows the language's own name with its English name beside it.
 */
export function LanguageSwitcher({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { locale, setLocale, pending, t } = useLocale();
  const current = LOCALE_LABELS[locale];

  return (
    <div
      className={cn(
        "flex items-center gap-2 text-sm",
        !compact && "text-muted-foreground",
      )}
    >
      {!compact ? (
        <span className="sr-only sm:not-sr-only sm:inline">
          {t("common.language")}
        </span>
      ) : null}
      <Menu.Root>
        <Menu.Trigger
          disabled={pending}
          aria-label={`${t("common.language")}: ${current.native}`}
          className={cn(
            "db-lang-trigger group inline-flex touch-manipulation items-center gap-1.5 text-sm text-foreground",
            compact
              ? "h-9 rounded-full px-3 max-md:min-h-11"
              : "h-10 min-w-[11rem] justify-between rounded-[var(--radius)] px-3 max-md:min-h-11",
          )}
        >
          <Languages
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
            strokeWidth={1.75}
          />
          <span className={cn("truncate", compact ? "max-w-[6.5rem]" : "flex-1 text-left")}>
            {current.native}
          </span>
          <ChevronDown
            aria-hidden
            className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[popup-open]:rotate-180"
          />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            align={compact ? "end" : "start"}
            sideOffset={6}
            className="z-50"
          >
            <Menu.Popup className="db-popover max-h-[min(24rem,var(--available-height))] min-w-52 overflow-y-auto rounded-[12px] border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
              <Menu.RadioGroup
                value={locale}
                onValueChange={(value) => setLocale(value as Locale)}
              >
                {LOCALES.map((code) => {
                  const label = LOCALE_LABELS[code];
                  return (
                    <Menu.RadioItem
                      key={code}
                      value={code}
                      closeOnClick
                      lang={label.bcp47}
                      className="flex h-9 cursor-default items-center gap-3 rounded-[8px] px-2.5 text-sm outline-none select-none data-[highlighted]:bg-foreground/[.06] data-[checked]:font-medium"
                    >
                      <span className="flex-1 truncate">{label.native}</span>
                      {code !== "en" ? (
                        <span lang="en" className="text-xs text-muted-foreground">
                          {label.english}
                        </span>
                      ) : null}
                      <span className="flex size-4 items-center justify-center">
                        <Menu.RadioItemIndicator>
                          <Check aria-hidden className="size-4 text-brand" strokeWidth={2} />
                        </Menu.RadioItemIndicator>
                      </span>
                    </Menu.RadioItem>
                  );
                })}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}
