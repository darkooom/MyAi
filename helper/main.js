/**
 * Starts the helper: serves MyAi at http://127.0.0.1:4601/ and opens it in
 * the browser. `npm run helfer` comes here through helper/dev.js, which builds
 * the page from the source; the finished program through helper/program.js,
 * which brings the page along.
 */
import { spawn } from "node:child_process";
import { request } from "node:http";

import { routes } from "./api.js";
import { HOST, PORT } from "./guard.js";
import { createHelper, VERSION } from "./server.js";

/** Where the key goes into the page. */
export const MARK = "__MYAI_HELPER_KEY__";

const SAY = {
  running: (url) => `MyAi Helfer läuft: ${url}\nMyAi helper is running: ${url}\nZum Beenden dieses Fenster schließen. / Close this window to stop it.`,
  already: (url) => `Der Helfer läuft schon. MyAi öffnet sich: ${url}\nThe helper is already running. Opening MyAi: ${url}`,
  busy: (port) => `Port ${port} ist von einem anderen Programm belegt. Beende es und starte den Helfer neu.\nPort ${port} is taken by another program. Quit it and start the helper again.`,
};

export function openBrowser(url) {
  const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  try { spawn(cmd, args, { stdio: "ignore", detached: true }).unref(); } catch { /* the address is printed anyway */ }
}

/** Does a MyAi helper answer on this port? It says so even when it turns us away. */
const ours = (port) => new Promise((done) => {
  const req = request({ host: HOST, port, path: "/api/hello", timeout: 2000 }, (res) => { res.resume(); done(res.headers["x-myai"] === "1"); });
  req.on("error", () => done(false));
  req.on("timeout", () => { req.destroy(); done(false); });
  req.end();
});

/**
 * @param template the page with MARK where the key goes
 * @param flags from the command line: --no-open, --selbsttest; for development only:
 *   --heimnetz-erlauben (read pages on this computer) and --wikipedia=URL (a stand-in)
 */
export async function start(template, argv = process.argv.slice(2), { home = true } = {}) {
  const page = (key) => template.replace(MARK, key);
  const homeNet = home && argv.includes("--heimnetz-erlauben");
  // Development only, with the home network allowed: a stand-in for Wikipedia.
  const fake = homeNet ? argv.find((a) => a.startsWith("--wikipedia="))?.slice(12) : null;
  const wiki = fake ? () => fake.replace(/\/$/, "") : undefined;
  if (argv.includes("--selbsttest")) return selfTest(page);
  let helper = null;
  const quit = () => { setTimeout(() => void helper.close().then(() => process.exit(0)), 100); return { bye: true }; };
  helper = createHelper({ page, routes: [{ method: "POST", path: /^\/api\/quit$/, run: quit }, ...routes({ homeNet, ...(wiki ? { wiki } : {}) })] });
  const url = `http://${HOST}:${PORT}/`;
  try {
    await helper.listen(PORT);
  } catch (e) {
    if (e.code !== "EADDRINUSE") throw e;
    if (await ours(PORT)) { console.log(SAY.already(url)); if (!argv.includes("--no-open")) openBrowser(url); return null; }
    console.error(SAY.busy(PORT));
    process.exitCode = 1;
    return null;
  }
  console.log(SAY.running(url));
  if (homeNet) console.log("Achtung: Heimnetz-Adressen sind erlaubt (nur zum Entwickeln). / Warning: home network addresses allowed (development only).");
  if (!argv.includes("--no-open")) openBrowser(url);
  const stop = () => { void helper.close().then(() => process.exit(0)); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  return helper;
}

/** For the build: start on a free port, ask the page and the door, and say whether all is well. */
async function selfTest(page) {
  const helper = createHelper({ page, routes: routes({}) });
  const port = await helper.listen(0);
  const get = (path, headers = {}) => new Promise((done, fail) => {
    const req = request({ host: HOST, port, path, headers: { host: `${HOST}:${port}`, ...headers } }, (res) => { let text = ""; res.on("data", (c) => (text += c)); res.on("end", () => done({ status: res.statusCode, text })); });
    req.on("error", fail);
    req.end();
  });
  const home = await get("/");
  const hello = await get("/api/hello", { "x-myai-key": helper.key });
  const locked = await get("/api/hello");
  await helper.close();
  const ok = home.status === 200 && home.text.includes(helper.key) && home.text.includes("connect-src 'self'") && hello.status === 200 && JSON.parse(hello.text).version === VERSION && locked.status === 403;
  console.log(ok ? `selbsttest ok ${VERSION}` : `selbsttest FAILED ${home.status} ${hello.status} ${locked.status}`);
  process.exitCode = ok ? 0 : 1;
  return null;
}
