/**
 * Visual QA capture for the world.
 *
 * Boots the client's preview entry in headless Chromium and screenshots the
 * scene from a set of authored camera positions, so world changes can be
 * judged by looking at them instead of by reading source.
 *
 *   node tools/shoot-world.mjs [--out .visual/pass-1] [--only street,skyline]
 *
 * Requires the client dev server on :5173 (pnpm --filter @nfc/client dev).
 */

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.PREVIEW_URL ?? "http://localhost:5173/preview.html";
const args = process.argv.slice(2);
const argValue = (flag, fallback) => {
  const index = args.indexOf(flag);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const outDir = path.resolve(argValue("--out", ".visual/latest"));
const only = argValue("--only", null)?.split(",");

/** Authored viewpoints: what a player actually sees, plus diagnostic angles. */
const SHOTS = [
  {
    name: "01-spawn-driver",
    note: "Driver eye height at the spawn point looking down Main Street.",
    query: { cx: 0, cy: 2.2, cz: 12, tx: 0, ty: 2.4, tz: -20 },
  },
  {
    name: "02-town-square",
    note: "Roundabout with the town hall island.",
    query: { cx: 22, cy: 8, cz: -2, tx: 0, ty: 3, tz: -20 },
  },
  {
    name: "03-garage-street",
    note: "Garage frontage and the spawn apron.",
    query: { cx: -14, cy: 3.4, cz: 24, tx: 0, ty: 2, tz: 6 },
  },
  {
    name: "04-repo-row",
    note: "Repository district: the player's own buildings at mixed levels.",
    query: { cx: -30, cy: 6, cz: -34, tx: -6, ty: 6, tz: -62 },
  },
  {
    name: "05-repo-close",
    note: "Single repository building close up, facade legibility.",
    query: { cx: -26, cy: 5, cz: -48, tx: -34, ty: 7, tz: -56 },
  },
  {
    name: "06-downtown-approach",
    note: "Driving toward downtown; midground silhouettes.",
    query: { cx: 0, cy: 4, cz: -50, tx: 0, ty: 14, tz: -110 },
  },
  {
    name: "07-skyline",
    note: "High wide shot: overall composition and district separation.",
    query: { cx: 120, cy: 78, cz: 90, tx: -10, ty: 0, tz: -110 },
  },
  {
    name: "08-overhead",
    note: "Top down: street network, plot alignment, prop scatter.",
    query: { cx: 0, cy: 165, cz: 40, tx: 0, ty: 0, tz: -40 },
  },
  {
    name: "09-construction",
    note: "Scaffolding on in-progress plots.",
    query: { cx: 24, cy: 6, cz: 6, tx: 10, ty: 3, tz: -6, construction: 1 },
  },
  {
    name: "10-levels",
    note: "Level 1..5 progression side by side on the starter plots.",
    query: { cx: 0, cy: 10, cz: 34, tx: 0, ty: 4, tz: -12, levels: "1,2,3,4,5,1" },
  },
];

const url = (query) => {
  const search = new URLSearchParams(
    Object.entries(query).map(([key, value]) => [key, String(value)]),
  );
  return `${BASE}?${search.toString()}`;
};

async function main() {
  await mkdir(outDir, { recursive: true });

  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--disable-lcd-text",
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  const problems = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });

  const targets = only ? SHOTS.filter((shot) => only.some((k) => shot.name.includes(k))) : SHOTS;

  for (const shot of targets) {
    const before = problems.length;
    await page.goto(url(shot.query), { waitUntil: "load", timeout: 120_000 });
    try {
      await page.waitForFunction(() => window.__WORLD_READY === true, null, {
        timeout: 180_000,
      });
    } catch {
      problems.push(`${shot.name}: never signalled ready`);
    }
    await page.waitForTimeout(1200);
    const file = path.join(outDir, `${shot.name}.png`);
    await page.screenshot({ path: file });
    const fresh = problems.slice(before);
    console.log(`${shot.name}  ${shot.note}${fresh.length ? `\n   ! ${fresh.join("\n   ! ")}` : ""}`);
  }

  await browser.close();

  if (problems.length) {
    console.log(`\n${problems.length} runtime problem(s) captured.`);
  }
  console.log(`\nWrote ${targets.length} shots to ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
