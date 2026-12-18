import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

// Building the program takes a while and copies Node: only when asked (MYAI_BUILD=1), and in the release workflow.
test("the helper becomes a program that starts and keeps strangers out", { skip: process.env.MYAI_BUILD !== "1" }, () => {
  const out = execFileSync(process.execPath, ["helper/build.mjs"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  assert.match(out, /selbsttest ok/);
});
