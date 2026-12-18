/**
 * Learning from the web, without a browser in sight: which pages become
 * entries, when she looks things up by herself, what of it is worth showing,
 * and what happens when a person takes it over. Nothing found by herself goes
 * into her memory until a person says so.
 */
import { freshId, index, most, MOST, passages, pieces, search } from "./memory.js";

export const LEARN = { every: 6 * 3600_000, opening: 3600_000, check: 10 * 60_000, queries: 10, pages: 30, found: 300, perPage: 3, fit: 0.3, interests: 30, sites: 20 };

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Pages read from the web become entries: one page, one entry (or a few, if it is long). The same address again replaces it. */
export function addPages(ai, pages, now = Date.now()) {
  let added = 0;
  let replaced = 0;
  let full = false;
  for (const page of pages) {
    const old = ai.entries.filter((e) => e.type === "web" && e.source === page.url);
    if (old.length) {
      replaced++;
      ai.entries = ai.entries.filter((e) => !old.includes(e));
      ai.feedback = ai.feedback.filter((f) => !old.some((e) => e.id === f.entry));
    }
    const parts = pieces(page.text.slice(0, MOST.file));
    const title = (page.title || page.url).slice(0, 190);
    for (const [i, part] of parts.entries()) {
      if (ai.entries.length >= MOST.entries) { full = true; break; }
      ai.entries.push({ id: freshId(ai), type: "web", title: i ? `${title} (${i + 1})` : title, text: part, source: page.url.slice(0, 2000), added: (page.at ?? now) + i });
    }
    if (!full) added++;
    if (full) break;
  }
  if (ai.net && (added || replaced)) ai.stale = true;
  return { added, replaced, full };
}

/** Is it time to look things up? At opening after an hour, otherwise every six hours. */
export function due(ai, now = Date.now(), opening = false) {
  if (!ai.learn?.on) return false;
  const since = now - (ai.learn.last ?? 0);
  return since >= (opening ? LEARN.opening : LEARN.every);
}

/** What to look up: her open questions first (newest first), then what you are interested in. */
export function queries(ai) {
  const out = [];
  for (const q of [...(ai.open ?? [])].reverse().concat(ai.learn?.interests ?? [])) {
    const text = q.trim();
    if (text && !out.some((x) => same(x, text))) out.push(text.slice(0, 300));
    if (out.length >= LEARN.queries) break;
  }
  return out;
}

/**
 * From each page, the few passages that really are about its question: the
 * keyword search over the page must find most of what the question asks for.
 * Nothing she knows already or has already found is shown twice.
 * @returns the new finds, which are also added to ai.found (newest kept)
 */
export function keep(ai, pages, now = Date.now()) {
  const fresh = [];
  const known = (url, text) => ai.found.some((f) => f.url === url && f.text === text) || fresh.some((f) => f.url === url && f.text === text) ||
    ai.entries.some((e) => e.text.includes(text));
  for (const page of pages) {
    if (!page.query || typeof page.text !== "string") continue;
    const list = passages({ entries: [{ id: "p", type: "note", title: page.title ?? "", text: page.text.slice(0, MOST.text), added: 0 }] });
    const ix = index(list);
    const best = most(ix, page.query);
    if (!best) continue;
    for (const hit of search(ix, page.query, LEARN.perPage)) {
      if (hit.score / best < LEARN.fit) continue;
      const text = list[hit.at].text;
      if (known(page.url, text)) continue;
      let id;
      do id = `f${Math.random().toString(36).slice(2, 10)}`; while (ai.found.some((f) => f.id === id) || fresh.some((f) => f.id === id));
      fresh.push({ id, title: (page.title || page.url).slice(0, 200), text, url: page.url.slice(0, 2000), query: page.query.slice(0, 300), at: page.at ?? now });
    }
  }
  ai.found = [...ai.found, ...fresh].slice(-LEARN.found);
  return fresh;
}

/**
 * A person takes finds over: each becomes a web entry. If it answers one of
 * her open questions, that question is closed and she remembers the answer.
 * @returns how many were taken over (fewer, if her memory is full)
 */
export function accept(ai, ids, now = Date.now()) {
  let taken = 0;
  for (const id of ids) {
    const f = ai.found.find((x) => x.id === id);
    if (!f) continue;
    if (ai.entries.length >= MOST.entries) break;
    const entry = freshId(ai);
    ai.entries.push({ id: entry, type: "web", title: f.title, text: f.text, source: f.url, added: now + taken });
    if (ai.open.some((q) => same(q, f.query))) {
      ai.open = ai.open.filter((q) => !same(q, f.query));
      ai.feedback = [...ai.feedback.filter((x) => x.q !== f.query), { q: f.query, entry }].slice(-MOST.feedback);
    }
    ai.found = ai.found.filter((x) => x !== f);
    taken++;
  }
  if (taken && ai.net) ai.stale = true;
  return taken;
}

export function discard(ai, ids) {
  ai.found = ai.found.filter((f) => !ids.includes(f.id));
}

/** Memories from before stage 2 lack the new parts. */
export function ready(ai) {
  ai.learn ??= { on: false, interests: [], sites: [], last: 0 };
  ai.found ??= [];
  return ai;
}
