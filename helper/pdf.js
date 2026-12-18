/**
 * The text of a PDF, read with pdf.js. The file comes in as bytes, is read in
 * memory and forgotten; nothing is written to disk.
 */
import * as worker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { getDocument, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";

import { Refusal } from "./server.js";

// pdf.js would otherwise load its worker from a file; the helper brings it along.
globalThis.pdfjsWorker ??= worker;

export const PDF = { bytes: 50_000_000, text: 400_000, pages: 2000 };

/** One page: pieces on one line are joined, a new line starts where the text moves down. */
function lines(items) {
  let out = "";
  let y = null;
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    const at = item.transform?.[5];
    if (y !== null && at !== undefined && Math.abs(at - y) > 2 && !out.endsWith("\n")) out += "\n";
    out += item.str;
    if (item.hasEOL) out += "\n";
    if (at !== undefined) y = at;
  }
  return out.replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").trim();
}

/** @returns {Promise<{ text: string, pages: number }>} */
export async function readPdf(bytes) {
  if (bytes.length > PDF.bytes) throw new Refusal(413, "size");
  if (bytes.subarray(0, 1024).indexOf("%PDF-") < 0) throw new Refusal(415, "type");
  let doc;
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: VerbosityLevel.ERRORS, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: true });
  try {
    doc = await task.promise;
  } catch (e) {
    await task.destroy();
    throw new Refusal(422, e?.name === "PasswordException" ? "locked" : "broken");
  }
  try {
    const parts = [];
    let size = 0;
    for (let n = 1; n <= Math.min(doc.numPages, PDF.pages) && size < PDF.text; n++) {
      const page = await doc.getPage(n);
      const text = lines((await page.getTextContent()).items);
      page.cleanup();
      if (text) { parts.push(text); size += text.length + 2; }
    }
    return { text: parts.join("\n\n").slice(0, PDF.text), pages: doc.numPages };
  } catch {
    throw new Refusal(422, "broken");
  } finally {
    await task.destroy();
  }
}
