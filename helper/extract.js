/**
 * The words of a web page, without a browser: menus, scripts and forms are
 * left out, the article is preferred to the rest, and nothing in the page is
 * ever run. What comes out is plain text; the app shows it as text only.
 */
export const MOST = { text: 400_000, title: 200, links: 500 };

const RAW = new Set(["script", "style", "textarea", "title", "xmp", "noscript", "template", "iframe", "noembed", "noframes"]);
const SKIP = new Set(["script", "style", "noscript", "template", "svg", "math", "nav", "aside", "form", "iframe", "object", "select", "button", "canvas", "dialog", "head"]);
const EDGE = new Set(["header", "footer"]); // left out, unless they belong to the article itself
const BLOCK = new Set(["p", "div", "li", "ul", "ol", "dl", "dt", "dd", "tr", "table", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article", "main", "blockquote", "pre", "figure", "figcaption", "address", "details", "summary", "caption"]);
const VOID = new Set(["br", "hr", "img", "input", "meta", "link", "area", "base", "col", "embed", "source", "track", "wbr", "param"]);

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü",
  szlig: "ß", euro: "€", copy: "©", reg: "®", trade: "™", hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", sbquo: "‚",
  ldquo: "“", rdquo: "”", bdquo: "„", laquo: "«", raquo: "»", lsaquo: "‹", rsaquo: "›", middot: "·", bull: "•", deg: "°", eacute: "é",
  egrave: "è", ecirc: "ê", aacute: "á", agrave: "à", acirc: "â", ccedil: "ç", oacute: "ó", ograve: "ò", ocirc: "ô", iacute: "í",
  uacute: "ú", ntilde: "ñ", Eacute: "É", times: "×", divide: "÷", sect: "§", para: "¶", frac12: "½", frac14: "¼", frac34: "¾",
  sup2: "²", sup3: "³", micro: "µ", plusmn: "±", thinsp: " ", ensp: " ", emsp: " ", zwnj: "", zwj: "", lrm: "", rlm: "", pound: "£", yen: "¥", cent: "¢",
};

export function entities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);?/gi, (all, name) => {
    if (name[0] === "#") {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
    }
    return NAMED[name] ?? NAMED[name.toLowerCase()] ?? all;
  });
}

function attributes(text) {
  const out = {};
  for (const m of text.matchAll(/([^\s"'=<>/]+)\s*(?:=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g)) {
    const key = m[1].toLowerCase();
    if (key in out) continue;
    let value = m[2] ?? "";
    if (value[0] === '"' || value[0] === "'") value = value.slice(1, -1);
    out[key] = entities(value);
  }
  return out;
}

/** Same text, calmer: one space between words, trimmed lines, at most one empty line in a row. */
export const calm = (text) => text.replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/** @returns {{ title: string, text: string, links: string[], labels: { [link: string]: string } }} labels: the words on each link */
export function extract(html, address) {
  const source = String(html).replace(/<!--[\s\S]*?(-->|$)/g, " ").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, " ");
  let base;
  try { base = new URL(address); } catch { base = null; }
  const all = []; // text outside anything skipped
  const core = []; // text inside article or main
  const links = new Set();
  const labels = new Map(); // link -> the words on it
  let label = null; // the link being read
  let title = "";
  let heading = null; // text of the first h1, while it is being read
  let firstHeading = "";
  const skip = new Map(); // tag -> how deep we are inside it
  let skipping = 0;
  let inside = 0; // depth inside article/main
  const put = (s) => { if (label) labels.set(label, (labels.get(label) ?? "") + s); if (skipping) return; all.push(s); if (inside) core.push(s); if (heading !== null) heading += s; };

  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let at = 0;
  let m;
  while ((m = tag.exec(source))) {
    if (m.index > at) put(entities(source.slice(at, m.index)));
    at = tag.lastIndex;
    const closing = m[1] === "/";
    const name = m[2].toLowerCase();
    const attrs = closing ? {} : attributes(m[3]);
    if (!closing && RAW.has(name) && !m[3].trim().endsWith("/")) {
      // Raw text runs to its own end tag, whatever it contains.
      const end = new RegExp(`</${name}\\s*>`, "ig");
      end.lastIndex = at;
      const found = end.exec(source);
      const inner = source.slice(at, found ? found.index : source.length);
      at = tag.lastIndex = found ? end.lastIndex : source.length;
      if (name === "title" && !title) title = calm(entities(inner));
      else if (name === "textarea" && !skipping) put(`\n${entities(inner)}\n`);
      continue;
    }
    if (name === "base" && attrs.href && base) { try { base = new URL(attrs.href, base); } catch { /* keep */ } }
    if (name === "a" && !closing && attrs.href && base) {
      try {
        const u = new URL(attrs.href, base);
        u.hash = "";
        if ((u.protocol === "http:" || u.protocol === "https:") && (links.has(u.href) || links.size < MOST.links)) { links.add(u.href); label = u.href; }
      } catch { /* not an address */ }
    }
    if (name === "a" && closing) label = null;
    const hides = SKIP.has(name) || (EDGE.has(name) && !inside);
    if (hides && !VOID.has(name)) {
      const depth = skip.get(name) ?? 0;
      if (closing) { if (depth > 0) { skip.set(name, depth - 1); skipping--; } }
      else { skip.set(name, depth + 1); skipping++; }
      continue;
    }
    if ((name === "article" || name === "main") && !skipping) inside = Math.max(0, inside + (closing ? -1 : 1));
    if (name === "h1" && !skipping) {
      if (!closing && !firstHeading && heading === null) heading = "";
      else if (closing && heading !== null) { firstHeading = calm(heading); heading = null; }
    }
    if (name === "img" && attrs.alt && !skipping) put(` ${attrs.alt} `);
    if (BLOCK.has(name)) put("\n");
    else if (name === "td" || name === "th") put(" ");
  }
  if (at < source.length) put(entities(source.slice(at)));
  const main = calm(core.join(""));
  const text = main.length >= 200 ? main : calm(all.join(""));
  const said = Object.fromEntries([...labels].map(([k, v]) => [k, calm(v).slice(0, 200)]));
  return { title: (title || firstHeading).slice(0, MOST.title), text: text.slice(0, MOST.text), links: [...links], labels: said };
}

/** A page as the crawler got it: HTML is taken apart, plain text stays as it is. */
export function read(page) {
  if (/text\/plain/.test(page.type ?? "")) {
    const url = new URL(page.url);
    let name = url.pathname.split("/").filter(Boolean).pop() ?? "";
    try { name = decodeURIComponent(name); } catch { /* keep as it is */ }
    name ||= url.hostname;
    return { title: name.slice(0, MOST.title), text: calm(page.text).slice(0, MOST.text), links: [], labels: {} };
  }
  return extract(page.text, page.url);
}
