/** Packs everything into one file that opens with a double click. */
import { createServer } from "node:http";
import { readFileSync, watch, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

import { build } from "esbuild";

import { shell } from "./src/shell.js";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const safe = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
const bundle = async (entry, extra = {}) => {
  const { outputFiles } = await build({ entryPoints: [here(entry)], bundle: true, minify: true, write: false, format: "iife", target: "es2022", charset: "utf8", legalComments: "none", ...extra });
  return outputFiles[0].text.trim();
};

/** The page. With `helper` (the helper's key) it is the one the helper serves. */
export async function make({ helper = null } = {}) {
  const worker = await bundle("./src/brain/worker.js");
  const js = await bundle("./src/app.js", { define: { WORKER: JSON.stringify(worker) } });
  const css = await bundle("./src/style.css", { loader: { ".woff2": "dataurl" } });
  return shell({ title: "MyAi", css, js: safe(js), helper });
}

const file = here("./MyAi.html");
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--check")) {
    // For CI: the file in the repository must match the source.
    if ((await make()) !== readFileSync(file, "utf8")) { console.error("MyAi.html is out of date. Run: npm run build"); process.exit(1); }
  } else {
    const write = async () => { const html = await make(); writeFileSync(file, html); console.log(`MyAi.html  ${(html.length / 1024).toFixed(0)} KB`); };
    await write();
    if (process.argv.includes("--serve")) {
      let timer;
      watch(here("./src"), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(() => write().catch((e) => console.error(e.message)), 80); });
      const port = Number(process.env.PORT ?? 4600);
      createServer((_, res) => res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(readFileSync(file))).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
    }
  }
}
