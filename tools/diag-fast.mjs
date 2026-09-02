/** Fast capture: screenshot every 1s for 20s from canvas appear (demo flow). */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.resolve(".visual/diag-fast");
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on("console", (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => logs.push(`PAGEERROR: ${e.message}`));

await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /continue as demo/i }).click();
await page.waitForSelector("canvas", { timeout: 30000 });

const t0 = Date.now();
for (let i = 0; i < 20; i += 1) {
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  const speed = await page
    .locator("text=/km\\/h/")
    .first()
    .textContent()
    .catch(() => "?");
  const shot = await page.screenshot({ type: "png" });
  await writeFile(path.join(OUT, `e${elapsed.padStart(5, "0")}s.png`), shot);
  console.log(`elapsed=${elapsed}s speed=${speed?.trim()}`);
  await page.waitForTimeout(1000);
}

await writeFile(path.join(OUT, "console.log"), logs.join("\n"));
await browser.close();
