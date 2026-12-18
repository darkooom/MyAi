/** The finished program: the page comes along inside it (PAGE, set by helper/build.mjs). */
import { MARK, start } from "./main.js";

/* global PAGE */
void MARK;
start(PAGE, process.argv.slice(2), { home: false }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
