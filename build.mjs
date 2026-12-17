/** Packs everything into one file that opens with a double click. */
import { createServer } from "node:http";
import { readFileSync, watch, writeFileSync } from "node:fs";

import { build } from "esbuild";

import { shell } from "./src/shell.js";

const safe = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
const bundle = async (entry, extra = {}) => {
  const { outputFiles } = await build({ entryPoints: [entry], bundle: true, minify: true, write: false, format: "iife", target: "es2022", charset: "utf8", legalComments: "none", ...extra });
  return outputFiles[0].text.trim();
};

async function make() {
  const worker = await bundle("src/brain/worker.js");
  const js = await bundle("src/app.js", { define: { WORKER: JSON.stringify(worker) } });
  const css = await bundle("src/style.css", { loader: { ".woff2": "dataurl" } });
  return shell({ title: "MyAi", css, js: safe(js) });
}

if (process.argv.includes("--check")) {
  // For CI: the file in the repository must match the source.
  if ((await make()) !== readFileSync("MyAi.html", "utf8")) { console.error("MyAi.html is out of date. Run: npm run build"); process.exit(1); }
} else {
  const write = async () => { const html = await make(); writeFileSync("MyAi.html", html); console.log(`MyAi.html  ${(html.length / 1024).toFixed(0)} KB`); };
  await write();
  if (process.argv.includes("--serve")) {
    let timer;
    watch("src", { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(() => write().catch((e) => console.error(e.message)), 80); });
    const port = Number(process.env.PORT ?? 4600);
    createServer((_, res) => res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(readFileSync("MyAi.html"))).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
  }
}
