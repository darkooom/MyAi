/**
 * robots.txt as RFC 9309 reads it: the group for "myai" if there is one, else
 * the one for "*"; the longest matching rule wins, and Allow wins a tie.
 */
export const AGENT = "myai";

/** @returns {{ rules: { allow: boolean, path: string }[], delay: number }} */
export function parse(text) {
  const groups = [];
  let current = null;
  let open = false; // still reading user-agent lines of one group
  for (const raw of String(text).split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const at = line.indexOf(":");
    if (at < 0) continue;
    const key = line.slice(0, at).trim().toLowerCase();
    const value = line.slice(at + 1).trim();
    if (key === "user-agent") {
      if (!open) { current = { agents: [], rules: [], delay: 0 }; groups.push(current); open = true; }
      current.agents.push(value.toLowerCase());
      continue;
    }
    if (!current) continue;
    open = false;
    if (key === "allow" || key === "disallow") { if (value) current.rules.push({ allow: key === "allow", path: value }); }
    else if (key === "crawl-delay") { const n = Number(value); if (Number.isFinite(n) && n > 0) current.delay = n; }
  }
  const pick = (test) => groups.filter((g) => g.agents.some(test));
  let chosen = pick((a) => a === AGENT || a.split("/")[0] === AGENT);
  if (!chosen.length) chosen = pick((a) => a === "*");
  return { rules: chosen.flatMap((g) => g.rules), delay: Math.max(0, ...chosen.map((g) => g.delay)) };
}

export const everything = { rules: [], delay: 0 };
export const nothing = { rules: [{ allow: false, path: "/" }], delay: 0 };

const patterns = new Map();
function pattern(rule) {
  let path = rule;
  if (!patterns.has(rule)) {
    // Rules may be written with "ä", addresses carry "%C3%A4".
    path = path.replace(/[^\x00-\x7f]/gu, (c) => encodeURIComponent(c));
    const end = path.endsWith("$");
    const body = (end ? path.slice(0, -1) : path).split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    patterns.set(rule, new RegExp(`^${body}${end ? "$" : ""}`));
  }
  return patterns.get(rule);
}

/** @param path the path with its query, e.g. "/a/b?c=1" */
export function allowed(robots, path) {
  let best = null;
  for (const rule of robots.rules) {
    if (!pattern(rule.path).test(path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}
