/**
 * Work that takes a while (reading a site, looking things up): it runs in the
 * helper, the page asks every second how far it is, and it can be stopped.
 * Results live only in memory and only until the page has taken them; a job
 * nobody asks about any more (the page was closed) stops by itself.
 */
import { randomBytes } from "node:crypto";

import { Refusal } from "./server.js";

export const JOBS = { most: 3, keep: 10 * 60_000, lonely: 60_000 };

export function createJobs(limits = {}) {
  const L = { ...JOBS, ...limits };
  const jobs = new Map();

  function sweep(now = Date.now()) {
    for (const [id, job] of jobs) {
      if (job.state === "running" && now - job.asked > L.lonely) job.controller.abort();
      if (job.state !== "running" && now - job.ended > L.keep) jobs.delete(id);
    }
  }
  const sweeper = setInterval(sweep, 5_000);
  sweeper.unref();

  /** @param run (job) => Promise; it fills job.pages and reads job.signal */
  function start(run) {
    sweep();
    if ([...jobs.values()].filter((j) => j.state === "running").length >= L.most) throw new Refusal(429, "busy");
    const controller = new AbortController();
    const job = { id: randomBytes(8).toString("hex"), state: "running", seen: 0, skipped: 0, current: "", pages: [], controller, signal: controller.signal, asked: Date.now(), ended: 0 };
    jobs.set(job.id, job);
    run(job).then(
      () => { job.state = job.signal.aborted ? "stopped" : "done"; },
      (e) => { job.state = job.signal.aborted ? "stopped" : "failed"; if (!job.signal.aborted) console.error(e); },
    ).finally(() => { job.ended = Date.now(); job.current = ""; });
    return { job: job.id };
  }

  function look(id, after = 0) {
    sweep();
    const job = jobs.get(id);
    if (!job) throw new Refusal(404, "job");
    job.asked = Date.now();
    const from = Math.max(0, Math.min(job.pages.length, Number.isInteger(after) ? after : 0));
    return { state: job.state, seen: job.seen, skipped: job.skipped, current: job.current, count: job.pages.length, pages: job.pages.slice(from) };
  }

  function stop(id) {
    const job = jobs.get(id);
    if (!job) throw new Refusal(404, "job");
    job.controller.abort();
    return { state: job.state === "running" ? "stopped" : job.state };
  }

  return { start, look, stop, close: () => { clearInterval(sweeper); for (const job of jobs.values()) job.controller.abort(); } };
}
