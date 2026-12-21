/**
 * Hand an email from the sign-in form to the sign-up form without putting it
 * in the address bar. A short-lived cookie scoped to /register carries it; the
 * register page reads it on the server and the form deletes it right away.
 */
export const REGISTER_PREFILL_COOKIE = "docbook_register_prefill";

export type RegisterPrefill = { email: string; from: "login" | "invite" };

/** Browser only. */
export function setRegisterPrefill(prefill: RegisterPrefill) {
  const value = encodeURIComponent(JSON.stringify(prefill));
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${REGISTER_PREFILL_COOKIE}=${value}; Max-Age=600; Path=/register; SameSite=Lax${secure}`;
}

/** Browser only: drop the cookie once the form has the email. */
export function clearRegisterPrefill() {
  document.cookie = `${REGISTER_PREFILL_COOKIE}=; Max-Age=0; Path=/register; SameSite=Lax`;
}

/** Server: parse the cookie value; anything odd is ignored. */
export function parseRegisterPrefill(raw: string | undefined): RegisterPrefill | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw)) as Partial<RegisterPrefill>;
    const email = typeof v.email === "string" ? v.email.trim() : "";
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}$/.test(email)) return null;
    return { email, from: v.from === "invite" ? "invite" : "login" };
  } catch {
    return null;
  }
}
