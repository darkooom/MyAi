/** Camera, photos and the drawing pad. All of them hand over the same small picture. */
import { raster } from "../brain/draw.js";
import { SIDE } from "../brain/see.js";
import { h } from "./dom.js";

const small = h("canvas", { width: SIDE, height: SIDE });
const pen = small.getContext("2d", { willReadFrequently: true });
function shrink(source, w, height) {
  const s = Math.min(w, height);
  pen.imageSmoothingQuality = "high";
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, SIDE, SIDE);
  pen.drawImage(source, (w - s) / 2, (height - s) / 2, s, s, 0, 0, SIDE, SIDE);
  const { data } = pen.getImageData(0, 0, SIDE, SIDE);
  const out = new Uint8Array(SIDE * SIDE * 3);
  for (let i = 0; i < SIDE * SIDE; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = data[i * 4 + c];
  return out;
}

export async function createCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, facingMode: "user" }, audio: false });
  const video = h("video", { muted: true, playsInline: true, autoplay: true });
  video.srcObject = stream;
  await video.play();
  return { element: h("div", { class: "lens on" }, video), read: () => shrink(video, video.videoWidth, video.videoHeight), stop: () => stream.getTracks().forEach((t) => t.stop()) };
}
export async function readPhoto(file) {
  const image = await createImageBitmap(file);
  try { return shrink(image, image.width, image.height); } finally { image.close(); }
}
export function thumb(rgb) {
  const c = h("canvas", { width: SIDE, height: SIDE });
  const g = c.getContext("2d");
  const image = g.createImageData(SIDE, SIDE);
  for (let i = 0; i < SIDE * SIDE; i++) { for (let k = 0; k < 3; k++) image.data[i * 4 + k] = rgb[i * 3 + k]; image.data[i * 4 + 3] = 255; }
  g.putImageData(image, 0, 0);
  return c;
}

export function drawPad({ label, onchange }) {
  const c = h("canvas", { class: "pad", width: 640, height: 640, role: "img", "aria-label": label });
  const hint = h("span", { class: "hint", "aria-hidden": "true" }, label);
  const g = c.getContext("2d");
  let strokes = [];
  let now = null;
  const paint = () => {
    g.clearRect(0, 0, 640, 640);
    Object.assign(g, { strokeStyle: "#f6e7cf", lineWidth: 16, lineCap: "round", lineJoin: "round" });
    for (const s of strokes) { g.beginPath(); g.moveTo(...s[0]); if (s.length === 1) g.lineTo(s[0][0] + 0.1, s[0][1]); for (const p of s) g.lineTo(...p); g.stroke(); }
    hint.hidden = strokes.length > 0;
  };
  const at = (e) => { const b = c.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 640, ((e.clientY - b.top) / b.height) * 640]; };
  const read = () => (strokes.flat().length > 4 ? raster(strokes) : null);
  c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); now = [at(e)]; strokes.push(now); paint(); });
  c.addEventListener("pointermove", (e) => { if (!now) return; for (const x of e.getCoalescedEvents?.() ?? [e]) now.push(at(x)); paint(); });
  for (const end of ["pointerup", "pointercancel"]) c.addEventListener(end, () => { if (!now) return; now = null; onchange?.(read()); });
  return { element: h("div", { class: "lens on" }, c, hint), read, wipe: () => { strokes = []; paint(); } };
}
