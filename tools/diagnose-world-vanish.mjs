/**
 * Reproduce + diagnose "world disappears / white background / car flickers".
 * Read-only probes via page.evaluate — does not modify app source.
 *
 * Usage: node tools/diagnose-world-vanish.mjs [seconds] [url]
 */

import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const BASE = process.argv[3] ?? process.env.APP_URL ?? "http://localhost:5173/";
const SECONDS = Number(process.argv[2] ?? 120);
const OUT = path.resolve(".visual/diag-world-vanish");

function isWhitish({ r, g, b }) {
  return r > 205 && g > 205 && b > 205;
}

function isTanFog({ r, g, b }) {
  // SKY.fog #d7b38f ≈ rgb(215,179,143)
  return r > 170 && r < 240 && g > 140 && g < 210 && b > 100 && b < 180;
}

/** Walk Three.js scene graph from R3F store if reachable. */
async function probeScene(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return { ok: false, reason: "no canvas" };

    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    const lost = gl?.isContextLost?.() ?? null;

    // R3F v8 attaches store on canvas via internal field — try common patterns.
    let state = null;
    for (const key of Object.keys(canvas)) {
      if (!key.startsWith("__")) continue;
      const val = canvas[key];
      if (val && typeof val === "object" && typeof val.getState === "function") {
        state = val.getState();
        break;
      }
      if (val?.store?.getState) {
        state = val.store.getState();
        break;
      }
      if (val?.getState) {
        state = val.getState();
        break;
      }
    }

    // Fallback: climb react fiber from canvas to find store
    if (!state) {
      const fiberKey = Object.keys(canvas).find((k) => k.startsWith("__reactFiber$"));
      let fiber = fiberKey ? canvas[fiberKey] : null;
      let hops = 0;
      while (fiber && hops < 40) {
        hops += 1;
        const props = fiber.memoizedProps;
        if (props?.store?.getState) {
          state = props.store.getState();
          break;
        }
        if (fiber.stateNode?.store?.getState) {
          state = fiber.stateNode.store.getState();
          break;
        }
        fiber = fiber.return;
      }
    }

    const scene = state?.scene ?? null;
    const camera = state?.camera ?? null;

    let meshCount = 0;
    let visibleMeshes = 0;
    let groupCount = 0;
    let starterTownGroup = null;
    const typeCounts = {};

    if (scene) {
      scene.traverse((obj) => {
        const t = obj.type;
        typeCounts[t] = (typeCounts[t] || 0) + 1;
        if (obj.type === "Group") groupCount += 1;
        if (obj.isMesh) {
          meshCount += 1;
          if (obj.visible) visibleMeshes += 1;
        }
        if (obj.name === "StarterTown" || obj.userData?.name === "StarterTown") {
          starterTownGroup = obj.uuid;
        }
      });
    }

    const bg = scene?.background;
    let background = null;
    if (bg?.isColor) {
      background = `#${bg.getHexString()}`;
    } else if (bg) {
      background = bg.constructor?.name ?? "unknown";
    }

    const fog = scene?.fog;
    let fogInfo = null;
    if (fog) {
      fogInfo = {
        type: fog.type,
        color: fog.color?.getHexString?.() ? `#${fog.color.getHexString()}` : null,
        density: fog.density ?? null,
      };
    }

    return {
      ok: true,
      lost,
      hasStore: Boolean(state),
      sceneChildren: scene?.children?.length ?? null,
      meshCount,
      visibleMeshes,
      groupCount,
      typeCountsTop: Object.fromEntries(
        Object.entries(typeCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 12),
      ),
      background,
      fog: fogInfo,
      environment: Boolean(scene?.environment),
      environmentIntensity: scene?.environmentIntensity ?? null,
      camera: camera
        ? {
            pos: [camera.position.x, camera.position.y, camera.position.z],
            far: camera.far,
            near: camera.near,
          }
        : null,
      starterTownGroup,
    };
  });
}

async function readPixels(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return null;
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl || gl.isContextLost()) return { lost: true };
    const w = canvas.width;
    const h = canvas.height;
    const sample = (x, y) => {
      const buf = new Uint8Array(4);
      gl.readPixels(x, h - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return { r: buf[0], g: buf[1], b: buf[2], a: buf[3] };
    };
    return {
      lost: false,
      center: sample(Math.floor(w / 2), Math.floor(h / 2)),
      bottom: sample(Math.floor(w / 2), Math.floor(h * 0.85)),
      top: sample(Math.floor(w / 2), Math.floor(h * 0.15)),
    };
  });
}

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const consoleLog = [];
const pageErrors = [];
const failedReqs = [];

page.on("console", (msg) => {
  consoleLog.push({ t: Date.now(), type: msg.type(), text: msg.text() });
});
page.on("pageerror", (err) => {
  pageErrors.push({ t: Date.now(), text: err.message, stack: err.stack ?? "" });
});
page.on("requestfailed", (req) => {
  failedReqs.push({ t: Date.now(), url: req.url(), err: req.failure()?.errorText ?? "" });
});

console.log(`[diag] loading ${BASE}`);
await page.goto(BASE, { waitUntil: "networkidle", timeout: 60000 });

const demoBtn = page.getByRole("button", { name: /continue as demo/i });
if (await demoBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
  await demoBtn.click();
  console.log("[diag] entered demo mode");
} else {
  console.log("[diag] no demo button — assuming already in game or preview");
}

await page.waitForSelector("canvas", { timeout: 30000 });
await page.waitForTimeout(5000);

const samples = [];
let failureAt = null;
let baselineMeshes = null;

for (let i = 0; i < SECONDS; i += 1) {
  if (i === 8) await page.keyboard.down("w");
  if (i === SECONDS - 5) await page.keyboard.up("w");

  const probe = await probeScene(page);
  const pixels = await readPixels(page);
  const shot = await page.screenshot({ type: "png" });
  await writeFile(path.join(OUT, `t${String(i).padStart(3, "0")}.png`), shot);

  if (baselineMeshes === null && probe.visibleMeshes > 50) {
    baselineMeshes = probe.visibleMeshes;
  }

  const center = pixels?.center ?? { r: 0, g: 0, b: 0 };
  const whitish = pixels && isWhitish(center);
  const meshDrop =
    baselineMeshes !== null &&
    probe.visibleMeshes !== null &&
    probe.visibleMeshes < baselineMeshes * 0.5;
  const envLost = i > 5 && probe.environment === false;

  const sample = {
    t: i,
    whitish,
    meshDrop,
    envLost,
    probe,
    pixels,
  };
  samples.push(sample);

  if (!failureAt && i > 10 && (whitish || meshDrop || envLost)) {
    failureAt = i;
    console.log(
      `[diag] FAILURE SIGNAL t=${i}s whitish=${whitish} meshDrop=${meshDrop} envLost=${envLost} meshes=${probe.visibleMeshes}/${baselineMeshes} bg=${probe.background}`,
    );
  }

  if (i % 15 === 0 || i < 3) {
    console.log(
      `[diag] t=${i}s meshes=${probe.visibleMeshes} env=${probe.environment} bg=${probe.background} center=rgb(${center.r},${center.g},${center.b}) lost=${pixels?.lost}`,
    );
  }

  await page.waitForTimeout(1000);
}

const report = {
  url: BASE,
  seconds: SECONDS,
  failureAt,
  baselineMeshes,
  pageErrors,
  failedReqs: failedReqs.slice(0, 80),
  consoleErrors: consoleLog.filter((e) => e.type === "error"),
  consoleWarns: consoleLog.filter((e) => e.type === "warning").slice(0, 50),
  samples: samples.map((s) => ({
    t: s.t,
    whitish: s.whitish,
    meshDrop: s.meshDrop,
    envLost: s.envLost,
    probe: s.probe,
    pixels: s.pixels,
  })),
};

await writeFile(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(`[diag] done → ${OUT}/report.json failureAt=${failureAt}`);

await browser.close();
