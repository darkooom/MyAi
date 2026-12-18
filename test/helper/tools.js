/** Shared by the helper tests: not a test itself. */
import { request } from "node:http";

/** A raw request, so that Host and Origin can be anything a stranger would send. */
export function call(port, { method = "GET", path = "/", headers = {}, body } = {}) {
  return new Promise((done, fail) => {
    const req = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => {
        const text = Buffer.concat(parts).toString("utf8");
        let data = text;
        try { data = JSON.parse(text); } catch { /* html */ }
        done({ status: res.statusCode, headers: res.headers, data });
      });
    });
    req.on("error", fail);
    req.end(body);
  });
}

/**
 * A small web site on this computer for the crawler to visit. Each path is a
 * string (an HTML page) or { status, location, type, body, wait }. Every visit
 * is written into `log` with the time it arrived.
 */
export async function site(pages) {
  const { createServer } = await import("node:http");
  const log = [];
  const server = createServer((req, res) => {
    const path = req.url;
    log.push({ path, at: Date.now() });
    const page = pages[path] ?? pages[path.split("?")[0]];
    if (page === undefined) { res.writeHead(404, { "content-type": "text/plain" }).end("missing"); return; }
    const p = typeof page === "string" ? { body: page, type: path === "/robots.txt" ? "text/plain" : "text/html; charset=utf-8" } : page;
    const send = () => {
      if (res.destroyed) return;
      const head = { "content-type": p.type ?? "text/html; charset=utf-8" };
      if (p.location) head.location = p.location;
      res.writeHead(p.status ?? 200, head).end(p.body ?? "");
    };
    if (p.wait) setTimeout(send, p.wait); else send();
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, log, close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }) };
}
