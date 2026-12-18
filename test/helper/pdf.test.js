import assert from "node:assert/strict";
import { test } from "node:test";

import { routes } from "../../helper/api.js";
import { createHelper } from "../../helper/server.js";
import { call, pdf } from "./tools.js";

test("reads the text of a PDF, page by page", async () => {
  const h = createHelper({ page: () => "", port: 0, routes: routes({}) });
  const port = await h.listen(0);
  const send = (body, type = "application/pdf") => call(port, { method: "POST", path: "/api/pdf", headers: { "x-myai-key": h.key, "content-type": type }, body });
  try {
    const ok = await send(pdf(["Größe und Übung\nzweite Zeile", "Seite zwei: Straße"]));
    assert.equal(ok.status, 200);
    assert.equal(ok.data.pages, 2);
    assert.equal(ok.data.text, "Größe und Übung\nzweite Zeile\n\nSeite zwei: Straße");
    assert.equal((await send(Buffer.from("Hallo, ich bin keine PDF."))).status, 415);
    assert.equal((await send(pdf(["x"]), "text/plain")).status, 415);
    const cut = await send(pdf(["Größe"]).subarray(0, 200));
    assert.equal(cut.status, 422);
    assert.equal(cut.data.why, "broken");
    const huge = Buffer.alloc(51_000_000, 32);
    huge.write("%PDF-1.4\n");
    assert.equal((await send(huge)).status, 413);
    // Nothing without the key.
    assert.equal((await call(port, { method: "POST", path: "/api/pdf", headers: { "content-type": "application/pdf" }, body: pdf(["x"]) })).status, 403);
  } finally { await h.close(); }
});
