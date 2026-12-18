/** `npm run helfer`: builds the page from the source and starts the helper. */
import { make } from "../build.mjs";
import { MARK, start } from "./main.js";

await start(await make({ helper: MARK }));
