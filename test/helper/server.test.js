import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { createHelper } from "../../helper/server.js";
import { shell } from "../../src/shell.js";
import { call } from "./tools.js";

const page = (key) => shell({ title: "MyAi", css: "", js: "1", helper: key });

test("the file version can reach nothing", () => {
  const html = readFileSync(new URL("../../MyAi.html", import.meta.url), "utf8");
  assert.ok(html.includes(`content="default-src 'none'; script-src`) && html.includes("connect-src 'none'; base-uri"));
  // The page code knows how a helper page looks (it builds shared pages), but carries no key.
  assert.ok(!/id="helper">\{/.test(html), "no key in the file version");
  assert.ok(!html.includes("4601"), "no helper address in the file version");
});

test("the helper page may only talk to its own address", () => {
  const plain = shell({ title: "MyAi", css: "", js: "1" });
  const served = page("k3y");
  assert.match(served, /connect-src 'self'/);
  assert.match(served, /<script type="application\/json" id="helper">\{"key":"k3y"\}<\/script>/);
  assert.equal(served.replace("connect-src 'self'", "connect-src 'none'").replace(/<script type="application\/json" id="helper">.*<\/script>\n/, ""), plain);
});

test("a page shared from the helper version carries no key", () => {
  // share() wraps the running code into a page of its own, without the helper part.
  const shared = shell({ title: "Merle", css: "", js: "1", carried: "{}" });
  assert.match(shared, /connect-src 'none'/);
  assert.ok(!/id="helper">\{/.test(shared));
});

test("strangers are turned away", async () => {
  const helper = createHelper({ page, port: 0 });
  const port = await helper.listen(0);
  const key = { "x-myai-key": helper.key };
  try {
    assert.equal((await call(port, { path: "/api/hello" })).status, 403);
    assert.equal((await call(port, { path: "/api/hello", headers: { "x-myai-key": "wrong" } })).status, 403);
    assert.equal((await call(port, { path: "/api/hello", headers: { ...key, host: `evil.example:${port}` } })).status, 421);
    const rebound = await call(port, { path: "/", headers: { host: `evil.example:${port}` } });
    assert.equal(rebound.status, 421);
    assert.ok(!JSON.stringify(rebound.data).includes(helper.key));
    assert.equal((await call(port, { path: "/api/hello", headers: { ...key, origin: "https://evil.example" } })).status, 403);
    assert.equal((await call(port, { path: "/api/hello", headers: { ...key, "sec-fetch-site": "same-site" } })).status, 403);
    const ok = await call(port, { path: "/api/hello", headers: { ...key, origin: `http://127.0.0.1:${port}`, "sec-fetch-site": "same-origin" } });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.myai, true);
    const home = await call(port);
    assert.equal(home.status, 200);
    assert.ok(home.data.includes(helper.key));
    assert.match(home.headers["content-security-policy"], /frame-ancestors 'none'/);
    assert.match(home.headers["content-security-policy"], /connect-src 'self'/);
    const moved = await call(port, { path: "/", headers: { host: `localhost:${port}` } });
    assert.equal(moved.status, 308);
    assert.equal(moved.headers.location, `http://127.0.0.1:${port}/`);
    assert.equal((await call(port, { path: "/nothing" })).status, 404);
  } finally {
    await helper.close();
  }
});
