/**
 * The helper's front door: it serves MyAi itself and answers the page it
 * served under /api/. Everything else is turned away.
 */
import { createServer } from "node:http";

import { policy } from "../src/shell.js";
import { check, HOST, newKey, PORT } from "./guard.js";

export const VERSION = "0.2.0";

const HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cross-origin-resource-policy": "same-origin",
  "cross-origin-opener-policy": "same-origin",
  "cache-control": "no-store",
  "x-myai": "1",
};

export class Refusal extends Error {
  constructor(status, why) { super(why); this.status = status; this.why = why; }
}

/** The request body, never more than `most` bytes. */
export function body(req, most) {
  return new Promise((done, fail) => {
    const parts = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > most) { fail(new Refusal(413, "size")); req.destroy(); return; }
      parts.push(c);
    });
    req.on("end", () => done(Buffer.concat(parts)));
    req.on("error", fail);
  });
}

export async function json(req, most = 1_000_000) {
  if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) throw new Refusal(415, "type");
  try { return JSON.parse((await body(req, most)).toString("utf8")); } catch (e) { if (e instanceof Refusal) throw e; throw new Refusal(400, "json"); }
}

/**
 * @param page (key) => the HTML of MyAi with that key inside
 * @param routes [{ method, path: RegExp, run: ({ req, match }) => result }], result is sent as JSON
 */
export function createHelper({ page, key = newKey(), port = PORT, routes = [] }) {
  const html = page(key);
  const table = [{ method: "GET", path: /^\/api\/hello$/, run: () => ({ myai: true, version: VERSION }) }, ...routes];
  const send = (res, status, data, type = "application/json; charset=utf-8", extra = {}) => {
    res.writeHead(status, { ...HEADERS, "content-type": type, ...extra });
    res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
  };
  const server = createServer(async (req, res) => {
    const real = server.address()?.port ?? port;
    const gate = check(req, key, real);
    if (!gate.ok) {
      if (gate.to) { res.writeHead(gate.status, { ...HEADERS, location: gate.to }); res.end(); return; }
      send(res, gate.status, { myai: true, why: gate.why });
      req.resume();
      return;
    }
    const path = req.url.split("?")[0];
    if (path === "/" && (req.method === "GET" || req.method === "HEAD")) {
      send(res, 200, html, "text/html; charset=utf-8", { "content-security-policy": `${policy("'self'")}; frame-ancestors 'none'`, "x-frame-options": "DENY" });
      return;
    }
    for (const r of table) {
      const match = r.method === req.method && path.match(r.path);
      if (!match) continue;
      try {
        const out = await r.run({ req, match, url: new URL(req.url, `http://${HOST}:${real}`) });
        send(res, out?.status ?? 200, out?.status ? out.data : out);
      } catch (e) {
        if (e instanceof Refusal) send(res, e.status, { why: e.why });
        else { console.error(e); send(res, 500, { why: "error" }); }
        req.resume();
      }
      return;
    }
    send(res, 404, { why: "missing" });
    req.resume();
  });
  return {
    server,
    key,
    listen: (at = port) => new Promise((done, fail) => { server.once("error", fail); server.listen(at, HOST, () => { server.off("error", fail); done(server.address().port); }); }),
    close: () => new Promise((done) => { server.closeAllConnections?.(); server.close(() => done()); }),
  };
}
