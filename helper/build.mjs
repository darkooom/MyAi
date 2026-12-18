/**
 * Builds the helper as a program of its own (Node "single executable
 * application"): the page, pdf.js and the helper in one file, put into a copy
 * of Node. On a Mac it also becomes "MyAi Helfer.app". Signing for others is
 * done by the release workflow; here a Mac copy is only signed for this computer.
 *
 *   npm run helfer:bauen            builds into dist/
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

import { make } from "../build.mjs";
import { MARK } from "./main.js";
import { VERSION } from "./server.js";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const dist = here("../dist/");
const mac = process.platform === "darwin";
const win = process.platform === "win32";
const name = win ? "MyAi-Helfer.exe" : "myai-helfer";
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" });
const mb = (path) => `${(statSync(path).size / 1e6).toFixed(1)} MB`;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// 1. One CommonJS file with everything. pdf.js warns at start that it cannot
//    draw (no canvas); the helper only reads text, so those lines are left out.
await build({
  entryPoints: [here("./program.js")],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  outfile: `${dist}helper.cjs`,
  define: { PAGE: JSON.stringify(await make({ helper: MARK })), "import.meta.url": "__myaiUrl" },
  banner: { js: 'var __myaiUrl = require("url").pathToFileURL(__filename).href; { const log = console.log; console.log = (...a) => { if (typeof a[0] === "string" && a[0].startsWith("Warning: Cannot")) return; log(...a); }; }' },
  legalComments: "none",
  logLevel: "warning",
});
console.log(`helper.cjs  ${mb(`${dist}helper.cjs`)}`);

// 2. The blob Node runs, inside a copy of Node itself.
writeFileSync(`${dist}sea-config.json`, JSON.stringify({ main: `${dist}helper.cjs`, output: `${dist}helper.blob`, disableExperimentalSEAWarning: true, useCodeCache: false, useSnapshot: false }));
run(process.execPath, ["--experimental-sea-config", `${dist}sea-config.json`]);
const exe = `${dist}${name}`;
copyFileSync(process.execPath, exe);
chmodSync(exe, 0o755);
if (mac) run("codesign", ["--remove-signature", exe]);
// Windows: Node's own signature would be broken by the change; without it the program is plainly unsigned.
if (win && process.env.SIGNTOOL) { try { run(process.env.SIGNTOOL, ["remove", "/s", exe]); } catch { console.warn("signtool could not remove the signature"); } }
const postject = here("../node_modules/postject/dist/cli.js");
run(process.execPath, [postject, exe, "NODE_SEA_BLOB", `${dist}helper.blob`, "--sentinel-fuse", "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2", ...(mac ? ["--macho-segment-name", "NODE_SEA"] : [])]);
// Signed for this computer only; the release signs again with the Developer ID.
if (mac) run("codesign", ["--sign", "-", "--force", exe]);
console.log(`${name}  ${mb(exe)}`);

// 3. On a Mac: an app that starts with a double click, without a terminal.
if (mac) {
  const app = `${dist}MyAi Helfer.app/Contents/`;
  mkdirSync(`${app}MacOS`, { recursive: true });
  mkdirSync(`${app}Resources`, { recursive: true });
  writeFileSync(`${app}Info.plist`, readFileSync(here("./mac/Info.plist"), "utf8").replaceAll("__VERSION__", VERSION));
  cpSync(exe, `${app}MacOS/myai-helfer`);
  run("codesign", ["--sign", "-", "--force", `${dist}MyAi Helfer.app`]);
  console.log("MyAi Helfer.app");
}

// 4. It must start, serve the page and keep strangers out.
run(exe, ["--selbsttest"]);
