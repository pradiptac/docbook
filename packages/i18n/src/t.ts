import { en, type MessageTree } from "./messages/en";
import { hi } from "./messages/hi";
import { bn } from "./messages/bn";
import { ta } from "./messages/ta";
import { te } from "./messages/te";
import { mr } from "./messages/mr";
import { gu } from "./messages/gu";
import { kn } from "./messages/kn";
import { ml } from "./messages/ml";
import { pa } from "./messages/pa";
import type { DeepPartial } from "./messages/types";
import { DEFAULT_LOCALE, type Locale } from "./locales";

type Leaves<T, P extends string = ""> = T extends string
  ? P
  : {
      [K in keyof T & string]: Leaves<
        T[K],
        P extends "" ? K : `${P}.${K}`
      >;
    }[keyof T & string];

export type MessageKey = Leaves<MessageTree>;

const catalogs: Record<Locale, DeepPartial<MessageTree> | MessageTree> = {
  en,
  hi,
  bn,
  ta,
  te,
  mr,
  gu,
  kn,
  ml,
  pa,
};

function getPath(tree: unknown, path: string): string | undefined {
  let cur: unknown = tree;
  for (const part of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function t(
  locale: Locale,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const primary = getPath(catalogs[locale], key);
  const fallback = getPath(en, key);
  let value = primary ?? fallback ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}

export function messagesFor(locale: Locale): MessageTree {
  if (locale === "en") return en;
  if (locale === "hi") return hi;
  // Deep enough for UI: prefer catalog leaf, else English.
  const overlay = catalogs[locale];
  const walk = (base: unknown, over: unknown): unknown => {
    if (typeof base === "string") {
      return typeof over === "string" ? over : base;
    }
    if (base && typeof base === "object") {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(base as object)) {
        out[k] = walk(
          (base as Record<string, unknown>)[k],
          over && typeof over === "object"
            ? (over as Record<string, unknown>)[k]
            : undefined,
        );
      }
      return out;
    }
    return base;
  };
  return walk(en, overlay) as MessageTree;
}

export { DEFAULT_LOCALE };
