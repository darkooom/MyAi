/**
 * Who may talk to the helper: only the page it served itself. That page has
 * the key; a page from anywhere else cannot read it, and a name that only
 * pretends to be this computer (DNS rebinding) fails the Host check.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";

export const HOST = "127.0.0.1";
export const PORT = 4601;

export const newKey = () => randomBytes(32).toString("base64url");

const same = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * @returns {{ ok: true } | { ok: false, status: number, why: string, to?: string }}
 * `to` is set when the right answer is a redirect to the one true address.
 */
export function check(req, key, port) {
  const host = req.headers.host ?? "";
  const path = (req.url ?? "/").split("?")[0];
  const api = path.startsWith("/api/");
  // Browsers keep two memories for 127.0.0.1 and localhost, so there is only one address.
  if (host === `localhost:${port}` && !api) return { ok: false, status: 308, why: "address", to: `http://${HOST}:${port}${path}` };
  if (host !== `${HOST}:${port}`) return { ok: false, status: 421, why: "host" };
  const origin = req.headers.origin;
  if (origin !== undefined && origin !== `http://${HOST}:${port}`) return { ok: false, status: 403, why: "origin" };
  if (!api) return { ok: true };
  const site = req.headers["sec-fetch-site"];
  if (site !== undefined && site !== "same-origin") return { ok: false, status: 403, why: "site" };
  if (!same(req.headers["x-myai-key"], key)) return { ok: false, status: 403, why: "key" };
  return { ok: true };
}
