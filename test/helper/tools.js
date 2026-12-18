/** Shared by the helper tests: not a test itself. */
import { request } from "node:http";

/** A raw request, so that Host and Origin can be anything a stranger would send. */
export function call(port, { method = "GET", path = "/", headers = {}, body } = {}) {
  return new Promise((done, fail) => {
    const req = request({ host: "127.0.0.1", port, method, path, agent: false, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => {
        const text = Buffer.concat(parts).toString("utf8");
        let data = text;
        try { data = JSON.parse(text); } catch { /* html */ }
        done({ status: res.statusCode, headers: res.headers, data });
      });
    });
    // A server that answers before it has read everything (413) may cut the upload short:
    // its answer is what counts, so an error only fails the call if no answer follows.
    req.on("error", (e) => setTimeout(() => fail(e), 1000));
    req.on("socket", (socket) => socket.on("error", () => {}));
    req.end(body);
  });
}

/**
 * A small web site on this computer for the crawler to visit. Each path is a
 * string (an HTML page), { status, location, type, body, wait }, or a function
 * of the address that gives one of those. Every visit
 * is written into `log` with the time it arrived.
 */
export async function site(pages) {
  const { createServer } = await import("node:http");
  const log = [];
  const server = createServer((req, res) => {
    const path = req.url;
    log.push({ path, at: Date.now() });
    let page = pages[path] ?? pages[path.split("?")[0]];
    if (typeof page === "function") page = page(new URL(path, "http://x"));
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

/**
 * A small real PDF, written by hand: one page per text, Helvetica, Latin-1
 * letters (so "Größe" and "Übung" need the font's own encoding to come out right).
 */
export function pdf(pages) {
  const latin = (s) => [...s].map((c) => { const n = c.charCodeAt(0); return n > 126 ? `\\${n.toString(8)}` : c.replace(/[()\\]/g, "\\$&"); }).join("");
  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const pagesId = objects.length + 1 + pages.length * 2;
  const kids = [];
  for (const text of pages) {
    const lines = text.split("\n").map((l, i) => `BT /F1 14 Tf 72 ${720 - i * 20} Td (${latin(l)}) Tj ET`).join("\n");
    const stream = add(`<< /Length ${Buffer.byteLength(lines, "latin1")} >>\nstream\n${lines}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${stream} 0 R >>`));
  }
  add(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => { const at = Buffer.byteLength(out, "latin1"); out += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
