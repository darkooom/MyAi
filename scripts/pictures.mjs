/**
 * Films the real app for the README. Needs Chrome, ffmpeg and the
 * WebP tools (cwebp, img2webp).
 *   npm run pictures            all pictures
 *   CHROME=/path npm run pictures
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import puppeteer from "puppeteer-core";

const out = resolve("docs/readme");
const temp = mkdtempSync(join(tmpdir(), "myai-"));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-gpu", "--ignore-gpu-blocklist"],
});

async function open(width, height, scale = 1, mobile = false) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile });
  await page.evaluateOnNewDocument(() => localStorage.setItem("myai.lang", "en"));
  await page.goto(pathToFileURL(resolve("MyAi.html")).href);
  await wait(2500);
  const click = (text) => page.evaluate((t) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(t)).click(), text);
  return { page, click };
}
const webp = (png, name, quality = 84) => execFileSync("cwebp", ["-quiet", "-q", String(quality), png, "-o", join(out, `${name}.webp`)]);
async function shot(page, name) {
  const png = join(temp, `${name}.png`);
  await page.screenshot({ path: png });
  webp(png, name);
  return png;
}
/** Records until `done` resolves and plays it back at `speed`. */
async function film(page, name, done, { speed = 1, width = 960 } = {}) {
  const frames = [];
  const cdp = await page.createCDPSession();
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    frames.push({ data, at: metadata.timestamp });
    void cdp.send("Page.screencastFrameAck", { sessionId });
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92 });
  await done();
  await cdp.send("Page.stopScreencast");
  const list = frames.map(({ data, at }, i) => {
    const file = join(temp, `${name}-${i}.jpg`);
    writeFileSync(file, Buffer.from(data, "base64"));
    return `file '${file}'\nduration ${(((frames[i + 1]?.at ?? at + 1.5 * speed) - at) / speed).toFixed(4)}`;
  });
  const script = join(temp, `${name}.txt`);
  writeFileSync(script, list.join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", script, "-vf", `fps=11,scale=${width}:-2:flags=lanczos`, join(temp, `${name}-f%04d.png`)]);
  const stills = readdirSync(temp).filter((f) => f.startsWith(`${name}-f`)).sort().map((f) => join(temp, f));
  execFileSync("img2webp", ["-loop", "0", "-d", "91", "-lossy", "-q", "52", "-m", "4", ...stills, "-o", join(out, `${name}.webp`)]);
}

/* Hero: a trained mind next to the promise. */
{
  const { page, click } = await open(1600, 760, 1);
  await page.click(".choice:nth-child(1)");
  await wait(400);
  await click("ready-made");
  await page.click("footer .main");
  await wait(400);
  await click("Fast-forward");
  await page.waitForSelector(".ask", { timeout: 60_000 });
  await page.type(".ask input", "how much is a scoop");
  await page.keyboard.press("Enter");
  await page.addStyleTag({ content: "#page,#top,#subtitle{visibility:hidden!important} .sign{position:fixed;left:980px;top:50%;transform:translateY(-50%);width:560px;z-index:9} .sign b{font:400 92px/1.1 Title;display:block;margin-bottom:22px} .sign p{font-size:31px;line-height:1.35;color:#d6ddd8}" });
  await page.evaluate(() => {
    const sign = document.createElement("div");
    sign.className = "sign";
    const name = document.createElement("b");
    name.textContent = "MyAi";
    const line = document.createElement("p");
    line.textContent = "Train your own AI and watch it come to life. No account, no cloud, no prior knowledge.";
    sign.append(name, line);
    document.body.append(sign);
  });
  await wait(900);
  const png = await shot(page, "hero");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-vf", "crop=1520:760:60:0,scale=1280:640", join(out, "social-preview.png")]);
}

/* From dust to mind: one complete lesson, shortened. */
{
  const { page, click } = await open(1200, 675);
  await page.click(".choice:nth-child(1)");
  await wait(400);
  await click("ready-made");
  await wait(1200);
  await film(page, "learning", async () => {
    await page.click("footer .main");
    await page.waitForSelector(".ask", { timeout: 60_000 });
    await wait(2200);
    await page.type(".ask input", "how mcuh is a scoop?", { delay: 95 });
    await page.keyboard.press("Enter");
    await wait(3500);
  }, { speed: 2.1 });
}

/* The single screens. */
{
  const { page, click } = await open(1440, 900);
  await page.hover(".choice:nth-child(2)");
  await wait(3600);
  await shot(page, "start");
  await page.click(".choice:nth-child(1)");
  await wait(400);
  await click("ready-made");
  await wait(2800);
  await shot(page, "teach");
  await page.click("footer .main");
  await wait(400);
  await click("Fast-forward");
  await page.waitForSelector(".ask", { timeout: 60_000 });
  for (const text of ["how mcuh is a scoop?", "anything without milk?", "do you have a dog?"]) {
    await page.type(".ask input", text);
    await page.keyboard.press("Enter");
    await wait(500);
  }
  await click("Teach it this");
  await wait(1200);
  await shot(page, "talk");
  await click("Pass it on");
  await wait(900);
  await shot(page, "share");
}
{
  const { page, click } = await open(1440, 900);
  await page.click(".choice:nth-child(2)");
  await wait(400);
  await click("ready-made");
  await page.click("footer .main");
  await wait(400);
  await click("Fast-forward");
  await page.waitForSelector(".pad", { timeout: 60_000 });
  await wait(2500);
  const box = await (await page.$(".pad")).boundingBox();
  const at = (i) => { const a = i * 0.8 * Math.PI; return [box.x + box.width / 2 + 108 * Math.sin(a), box.y + box.height / 2 + 8 - 108 * Math.cos(a)]; };
  await page.mouse.move(...at(0));
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(...at(i), { steps: 9 });
  await page.mouse.up();
  await wait(1100);
  await shot(page, "see");
}
{
  const { page, click } = await open(1440, 900);
  await click("Watch one learn first");
  await wait(13_500);
  await shot(page, "film");
  await page.waitForSelector(".paper", { timeout: 120_000 });
  await wait(7500);
  await shot(page, "write");
}
/* Three phones in a row. */
{
  const { page, click } = await open(390, 780, 2, true);
  const files = [];
  const snap = async (name) => { files.push(join(temp, `${name}.png`)); await page.screenshot({ path: files.at(-1) }); };
  await snap("phone1");
  await page.evaluate(() => document.querySelector(".choice").click());
  await wait(400);
  await click("ready-made");
  await wait(600);
  await page.evaluate(() => document.querySelector("footer .main").click());
  await wait(12_000);
  await snap("phone2");
  await click("Fast-forward");
  await page.waitForSelector(".ask", { timeout: 60_000 });
  await page.type(".ask input", "which flavours are there");
  await page.keyboard.press("Enter");
  await wait(1200);
  await page.evaluate(() => document.activeElement.blur());
  await snap("phone3");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...files.flatMap((f) => ["-i", f]), "-filter_complex", "[0]pad=iw+120:ih+120:60:60:0x0b1a20[a];[1]pad=iw+120:ih+120:60:60:0x0b1a20[b];[2]pad=iw+120:ih+120:60:60:0x0b1a20[c];[a][b][c]hstack=3,scale=1500:-2", join(temp, "phone.png")]);
  webp(join(temp, "phone.png"), "phone");
}
await browser.close();
console.log("docs/readme is up to date");
