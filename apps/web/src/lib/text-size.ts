/**
 * Plan H1: text size is saved per device (cookie + localStorage) and Simple
 * mode is mirrored into a cookie, so both apply before the first paint. The
 * account's own Simple mode setting stays the source of truth; SimpleModeSync
 * corrects the cookie on patient pages.
 */
export const TEXT_SIZES = ["normal", "large", "larger"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const TEXT_COOKIE = "db_text";
export const SIMPLE_COOKIE = "db_simple";

export const TEXT_INIT_SCRIPT = `(function(){try{var d=document.documentElement;function c(n){var m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?decodeURIComponent(m[1]):null}var t=c(${JSON.stringify(
  TEXT_COOKIE,
)})||localStorage.getItem(${JSON.stringify(TEXT_COOKIE)});if(${JSON.stringify(TEXT_SIZES)}.indexOf(t)!==-1)d.dataset.text=t;if(c(${JSON.stringify(
  SIMPLE_COOKIE,
)})==="1")d.dataset.simple="1";var n=navigator.connection;if(n&&(n.saveData||/(^|-)2g$/.test(n.effectiveType||"")))d.dataset.lite="1";}catch(e){}})();`;

const YEAR = 60 * 60 * 24 * 365;

function writeCookie(name: string, value: string | null) {
  document.cookie =
    value == null
      ? `${name}=; path=/; max-age=0; samesite=lax`
      : `${name}=${encodeURIComponent(value)}; path=/; max-age=${YEAR}; samesite=lax`;
}

/** Browser only. null goes back to the default size. */
export function applyTextSize(size: TextSize | null) {
  const d = document.documentElement;
  if (size && size !== "normal") d.dataset.text = size;
  else if (size === "normal") d.dataset.text = "normal";
  else delete d.dataset.text;
  writeCookie(TEXT_COOKIE, size);
  try {
    if (size) localStorage.setItem(TEXT_COOKIE, size);
    else localStorage.removeItem(TEXT_COOKIE);
  } catch {
    /* private mode */
  }
}

export function readTextSize(): TextSize | null {
  const v = document.documentElement.dataset.text;
  return (TEXT_SIZES as readonly string[]).includes(v ?? "")
    ? (v as TextSize)
    : null;
}

/** Browser only: mirror the account's Simple mode into the page and cookie. */
export function applySimpleMode(on: boolean) {
  const d = document.documentElement;
  if (on) d.dataset.simple = "1";
  else delete d.dataset.simple;
  writeCookie(SIMPLE_COOKIE, on ? "1" : null);
}
