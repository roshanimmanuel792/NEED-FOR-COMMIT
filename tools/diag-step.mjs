import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.resolve(".visual/diag-step");
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const failed = [];
page.on("requestfailed", (r) => failed.push({ url: r.url(), err: r.failure()?.errorText }));

await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /continue as demo/i }).click();
await page.waitForSelector("canvas");

const t0 = Date.now();
for (const targetMs of [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 7000, 8000, 10000]) {
  const wait = targetMs - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  const shot = await page.screenshot({ type: "png" });
  await writeFile(path.join(OUT, `t${String(targetMs).padStart(5, "0")}ms.png`), shot);
  console.log(`t=${targetMs}ms fileBytes=${shot.length}`);
}

await writeFile(path.join(OUT, "failed.json"), JSON.stringify(failed, null, 2));
await browser.close();
