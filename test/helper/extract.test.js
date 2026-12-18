import assert from "node:assert/strict";
import { test } from "node:test";

import { extract, read } from "../../helper/extract.js";

const long = "Bello ist ein Hund. Er wohnt bei Darko in Köln und frisst gern Karotten. ".repeat(4);

test("scripts, styles and menus are left out", () => {
  const page = extract(`<html><head><title>Über Bello</title><style>p{color:red}</style><script>var x = "<p>nicht</p>";</script></head>
    <body><nav><a href="/a">Start</a> Menü</nav><header>Kopf</header><p>${long}</p><footer>Impressum</footer>
    <form><input value="x">Suche</form><noscript>Bitte JavaScript</noscript></body></html>`, "https://example.com/hund");
  assert.equal(page.title, "Über Bello");
  assert.match(page.text, /Bello ist ein Hund/);
  for (const gone of ["color:red", "nicht", "Menü", "Kopf", "Impressum", "Suche", "JavaScript", "var x"]) assert.ok(!page.text.includes(gone), gone);
});

test("the article comes before the rest", () => {
  const page = extract(`<body><div>Werbung hier und da</div><article><header><h1>Bello</h1></header><p>${long}</p></article><aside>Mehr lesen</aside></body>`, "https://example.com/");
  assert.ok(page.text.startsWith("Bello\n"), page.text.slice(0, 40));
  assert.ok(!page.text.includes("Werbung"));
  assert.ok(!page.text.includes("Mehr lesen"));
  // A short article is no article: then the whole page counts.
  assert.match(extract("<body><p>Vorne</p><main>kurz</main></body>", "https://example.com/").text, /Vorne/);
});

test("markup in the text stays text, and nothing runs", () => {
  const page = extract(`<p>So schreibt man fett: &lt;b&gt;fett&lt;/b&gt; &amp; &#x263A; &#228;&uuml;</p><img src=x onerror="alert(1)"><p onclick="alert(2)">Klick</p>`, "https://example.com/");
  assert.match(page.text, /So schreibt man fett: <b>fett<\/b> & ☺ äü/);
  assert.ok(!page.text.includes("alert"));
  assert.ok(!page.text.includes("onerror"));
});

test("links are whole addresses, without anchors, and only to web pages", () => {
  const page = extract(`<base href="https://example.com/docs/"><a href="b.html#teil">b</a><a href='/c'>c</a><a href=d>d</a>
    <a href="javascript:alert(1)">x</a><a href="mailto:a@b.c">y</a><a href="https://other.org/">z</a><a href="b.html">again</a>`, "https://example.com/start");
  assert.deepEqual(page.links, ["https://example.com/docs/b.html", "https://example.com/c", "https://example.com/docs/d", "https://other.org/"]);
});

test("broken HTML does not break it", () => {
  for (const html of ["<p", "<p>offen <b>fett <i>schief</p>", "<script>nie zu", "<a href=\"x>kaputt", "<<<>>>", "&#99999999; &bogus; &", "<!-- nie zu"]) {
    const page = extract(html, "https://example.com/");
    assert.equal(typeof page.text, "string");
  }
  assert.match(extract("<p>offen <b>fett <i>schief</p>", "x").text, /offen fett schief/);
});

test("plain text stays as it is", () => {
  const page = read({ url: "https://example.com/notes/heute%20abend.txt", type: "text/plain", text: "Zeile eins\n\n\n\nZeile   zwei <b>" });
  assert.equal(page.title, "heute abend.txt");
  assert.equal(page.text, "Zeile eins\n\nZeile zwei <b>");
});
