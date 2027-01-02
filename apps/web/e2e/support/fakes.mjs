// Loaded into the test server before anything else (NODE_OPTIONS --import).
// The site runs its real Razorpay, email and SMS code; only the far end is
// played here, and nothing leaves this computer.
import fs from "node:fs";
const realFetch = globalThis.fetch;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const id = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return realFetch(input, init);
  const body = String(init?.body ?? "");
  if (url.hostname === "api.resend.com") {
    fs.appendFileSync(process.env.E2E_MAIL_LOG, `${body}\n`);
    return json({ id: id("mail") });
  }
  if (url.href === "https://api.razorpay.com/v1/orders") {
    const { amount, currency } = JSON.parse(body);
    return json({ id: id("order"), amount, currency, status: "created" });
  }
  fs.appendFileSync(`${process.env.E2E_MAIL_LOG}.blocked`, `${url.origin}${url.pathname}\n`);
  return json({ error: "blocked in tests" }, 503);
};
