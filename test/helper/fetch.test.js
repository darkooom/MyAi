import assert from "node:assert/strict";
import { test } from "node:test";

import { createFetcher, home } from "../../helper/fetch.js";
import { allowed, parse } from "../../helper/robots.js";
import { site } from "./tools.js";

test("robots.txt: the longest rule wins, and Allow wins a tie", () => {
  const r = parse("User-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\n\nUser-agent: other\nDisallow: /");
  assert.equal(allowed(r, "/"), true);
  assert.equal(allowed(r, "/private/x"), false);
  assert.equal(allowed(r, "/private/open/page"), true);
  assert.equal(allowed(r, "/a/b.pdf"), false);
  assert.equal(allowed(r, "/a/b.pdf?x=1"), true);
  const tie = parse("User-agent: *\nDisallow: /page\nAllow: /page");
  assert.equal(allowed(tie, "/page"), true);
});

test("robots.txt: a group for MyAi comes before the one for everybody", () => {
  const r = parse("User-agent: *\nDisallow: /\n\nUser-agent: MyAi\nUser-agent: other\nDisallow: /secret\nCrawl-delay: 3 # slow");
  assert.equal(allowed(r, "/page"), true);
  assert.equal(allowed(r, "/secret"), false);
  assert.equal(r.delay, 3);
  assert.equal(allowed(parse("User-agent: *\nDisallow: /ü"), "/%C3%BC/x"), false);
  assert.equal(allowed(parse(""), "/anything"), true);
});

test("the home network is never asked", () => {
  for (const a of ["127.0.0.1", "10.1.2.3", "192.168.0.1", "172.20.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:192.168.1.1"]) assert.equal(home(a), true, a);
  // IPv4 hidden in IPv6, as the address parser writes it.
  for (const a of ["::ffff:7f00:1", "::ffff:c0a8:101", "::7f00:1", "2002:7f00:1::", "2002:c0a8:101::1", "64:ff9b::a00:1", "2001:0:4136:e378::1", "fec0::1", "::", "0:0:0:0:0:0:0:1"]) assert.equal(home(a), true, a);
  for (const a of ["93.184.216.34", "172.32.0.1", "2a00:1450:4001::1", "8.8.8.8", "::ffff:5db8:d822", "2002:5db8:d822::1"]) assert.equal(home(a), false, a);
});

test("asks nicely: one second between pages of one host", async () => {
  const s = await site({ "/a": "<p>a</p>", "/b": "<p>b</p>", "/c": "<p>c</p>" });
  try {
    const f = createFetcher({ homeNet: true });
    const got = await Promise.all(["/a", "/b", "/c"].map((p) => f.get(`${s.url}${p}`)));
    assert.deepEqual(got.map((g) => g.text), ["<p>a</p>", "<p>b</p>", "<p>c</p>"]);
    // robots.txt first, then the three pages.
    assert.deepEqual(s.log.map((l) => l.path), ["/robots.txt", "/a", "/b", "/c"]);
    for (let i = 1; i < s.log.length; i++) assert.ok(s.log[i].at - s.log[i - 1].at >= 990, `gap ${s.log[i].at - s.log[i - 1].at}`);
  } finally { await s.close(); }
});

test("follows no redirect into a forbidden place", async () => {
  const s = await site({
    "/robots.txt": "User-agent: *\nDisallow: /private",
    "/jump": { status: 302, location: "/private/x" },
    "/home": { status: 302, location: "http://127.0.0.1:9/" },
  });
  try {
    const f = createFetcher({ homeNet: true, gap: 0 });
    assert.equal((await f.get(`${s.url}/jump`)).skipped, "robots");
    assert.equal((await f.get(`${s.url}/private/y`)).skipped, "robots");
    assert.ok(!s.log.some((l) => l.path.startsWith("/private")));
    // Without the development switch, this computer itself is out of reach.
    const strict = createFetcher({ gap: 0 });
    assert.equal((await strict.get(`${s.url}/home`)).skipped, "private");
    assert.equal((await strict.get("http://localhost:9/")).skipped, "private");
    assert.equal((await strict.get("http://[::1]:9/")).skipped, "private");
    for (const sneaky of ["http://[::ffff:127.0.0.1]:9/", "http://[::127.0.0.1]:9/", "http://[::ffff:192.168.1.1]/", "http://2130706433:9/", "http://0x7f.1:9/"])
      assert.equal((await strict.get(sneaky)).skipped, "private", sneaky);
  } finally { await s.close(); }
});

test("robots.txt that breaks allows nothing, one that is missing allows all", async () => {
  const broken = await site({ "/robots.txt": { status: 503 }, "/a": "<p>a</p>" });
  const missing = await site({ "/robots.txt": { status: 404 }, "/a": "<p>a</p>" });
  try {
    const f = createFetcher({ homeNet: true, gap: 0 });
    assert.equal((await f.get(`${broken.url}/a`)).skipped, "robots");
    assert.equal((await f.get(`${missing.url}/a`)).text, "<p>a</p>");
  } finally { await broken.close(); await missing.close(); }
});

test("takes only text, not too much, not forever", async () => {
  const s = await site({
    "/pic": { type: "image/png", body: "x" },
    "/big": { body: "x".repeat(3_000_000) },
    "/slow": { wait: 1500, body: "late" },
    "/loop": { status: 302, location: "/loop" },
    "/latin": { type: "text/html; charset=iso-8859-1", body: Buffer.from([0x47, 0x72, 0xf6, 0xdf, 0x65]) },
  });
  try {
    const f = createFetcher({ homeNet: true, gap: 0, timeout: 300 });
    assert.equal((await f.get(`${s.url}/pic`)).skipped, "type");
    assert.equal((await f.get(`${s.url}/big`)).skipped, "size");
    assert.equal((await f.get(`${s.url}/slow`)).skipped, "timeout");
    assert.equal((await f.get(`${s.url}/loop`)).skipped, "redirects");
    assert.equal((await f.get(`${s.url}/latin`)).text, "Größe");
    assert.equal((await f.get("ftp://example.com/")).skipped, "scheme");
    assert.equal((await f.get("javascript:alert(1)")).skipped, "scheme");
  } finally { await s.close(); }
});

test("stops when told to", async () => {
  const s = await site({ "/a": "<p>a</p>", "/b": "<p>b</p>" });
  try {
    const f = createFetcher({ homeNet: true });
    await f.get(`${s.url}/a`);
    const stop = new AbortController();
    const asking = f.get(`${s.url}/b`, { signal: stop.signal });
    stop.abort();
    assert.equal((await asking).skipped, "stopped");
    assert.ok(!s.log.some((l) => l.path === "/b"));
  } finally { await s.close(); }
});
