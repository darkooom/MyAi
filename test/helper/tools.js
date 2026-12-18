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
